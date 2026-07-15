"""
Trains the seat-demand and ASP models used by the browser demo.

IMPORTANT — on data provenance:
    Every row here is SYNTHETIC. It is generated from the parametric process in
    `make_dataset()` below and contains no real booking, revenue, or operator
    data from any company. The generator encodes publicly-obvious structure of
    intercity bus demand (bookings accelerate near departure, weekends and
    holidays run hot, demand falls as price rises) so that the modelling
    problem is realistic. Nothing proprietary is embedded, reproduced, or
    recoverable from the trained artifacts.

Run:
    python scripts/train.py

Writes:
    lib/model.json   — the trained ensembles, exported for in-browser inference
"""

import json
import pathlib

import numpy as np
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error
from sklearn.model_selection import train_test_split

SEED = 7
N_ROWS = 6000
CAPACITY = 40  # seats on the coach

FEATURES = [
    "lead_time_days",     # 0–30, days between booking snapshot and departure
    "day_of_week",        # 0=Mon … 6=Sun (departure day)
    "is_holiday_period",  # 0/1, festival or long-weekend window
    "route_tier",         # 1=thin … 5=trunk route
    "price_index",        # our fare relative to the route's baseline (0.7–1.4)
    "competitor_index",   # competitor fare relative to the same baseline
]


def make_dataset(rng):
    """Generate synthetic booking snapshots.

    Each row is one (service, snapshot) pair: how a departure looked N days out.
    """
    lead = rng.integers(0, 31, N_ROWS)
    dow = rng.integers(0, 7, N_ROWS)
    holiday = (rng.random(N_ROWS) < 0.18).astype(int)
    tier = rng.integers(1, 6, N_ROWS)
    price = rng.uniform(0.7, 1.4, N_ROWS)
    comp = np.clip(price + rng.normal(0, 0.12, N_ROWS), 0.65, 1.5)

    # ---- seat demand -------------------------------------------------------
    # Booking curve: demand builds slowly, then accelerates near departure.
    curve = 1.0 - np.exp(-(30 - lead) / 9.0)
    base = 6 + 5.2 * tier                      # trunk routes carry more
    weekend = np.where(np.isin(dow, [4, 5, 6]), 1.28, 1.0)
    festive = np.where(holiday == 1, 1.32, 1.0)
    elasticity = np.exp(-1.45 * (price - 1.0))  # own-price elasticity
    cross = np.exp(0.55 * (comp - price))       # cheaper than rivals -> more demand

    seats = base * curve * weekend * festive * elasticity * cross
    seats = seats + rng.normal(0, 1.6, N_ROWS)
    seats = np.clip(np.round(seats), 0, CAPACITY)

    # ---- average selling price --------------------------------------------
    # ASP firms up close to departure and under scarcity.
    baseline_fare = 380 + 95 * tier
    scarcity = 1.0 + 0.30 * (seats / CAPACITY)
    urgency = 1.0 + 0.22 * np.exp(-lead / 7.0)
    asp = baseline_fare * price * scarcity * urgency * festive
    asp = asp + rng.normal(0, 28, N_ROWS)
    asp = np.clip(np.round(asp), 200, 4000)

    X = np.column_stack([lead, dow, holiday, tier, price, comp])
    return X, seats, asp


def export_tree(tree):
    t = tree.tree_
    return {
        "l": t.children_left.tolist(),
        "r": t.children_right.tolist(),
        "f": t.feature.tolist(),
        "t": [round(v, 6) for v in t.threshold.tolist()],
        "v": [round(v, 6) for v in t.value[:, 0, 0].tolist()],
    }


def export_model(model):
    """Serialize a GradientBoostingRegressor to plain JSON.

    Prediction = init + learning_rate * sum(tree_i(x))
    """
    return {
        "init": float(model.init_.constant_[0][0]),
        "lr": float(model.learning_rate),
        "trees": [export_tree(est[0]) for est in model.estimators_],
    }


def walk(tree, x):
    """Reference tree traversal — mirrors the TypeScript implementation."""
    node = 0
    while tree["l"][node] != -1:
        node = tree["l"][node] if x[tree["f"][node]] <= tree["t"][node] else tree["r"][node]
    return tree["v"][node]


def predict_json(spec, X):
    out = np.full(len(X), spec["init"], dtype=float)
    for i, row in enumerate(X):
        out[i] += spec["lr"] * sum(walk(t, row) for t in spec["trees"])
    return out


def mape(y, yhat, min_actual=None):
    """Mean absolute percentage error.

    MAPE divides by the actual, so it explodes when the actual approaches zero:
    predicting 2 seats when 1 sold is a 100% error but a trivial miss in
    absolute terms. For count targets we therefore report MAPE only over rows
    with non-trivial demand (`min_actual`) and lean on MAE as the headline
    number instead. Reporting an unscoped MAPE on a count that touches zero
    would be a meaningless figure.
    """
    if min_actual is not None:
        keep = y >= min_actual
        y, yhat = y[keep], yhat[keep]
    return float(np.mean(np.abs(y - yhat) / np.abs(y)) * 100)


def main():
    rng = np.random.default_rng(SEED)
    X, seats, asp = make_dataset(rng)

    X_tr, X_te, s_tr, s_te, a_tr, a_te = train_test_split(
        X, seats, asp, test_size=0.2, random_state=SEED
    )

    params = dict(
        n_estimators=140,
        max_depth=3,
        learning_rate=0.09,
        subsample=0.9,
        random_state=SEED,
    )

    seat_model = GradientBoostingRegressor(**params).fit(X_tr, s_tr)
    asp_model = GradientBoostingRegressor(**params).fit(X_tr, a_tr)

    s_pred = seat_model.predict(X_te)
    a_pred = asp_model.predict(X_te)

    metrics = {
        "seats": {
            "mae": round(float(mean_absolute_error(s_te, s_pred)), 2),
            # scoped to rows with >= 5 seats sold; see mape() docstring
            "mape": round(mape(s_te, s_pred, min_actual=5), 1),
            "mape_note": "on services with >= 5 seats sold",
        },
        "asp": {
            "mae": round(float(mean_absolute_error(a_te, a_pred)), 1),
            "mape": round(mape(a_te, a_pred), 1),
            "mape_note": "all services",
        },
        "n_train": int(len(X_tr)),
        "n_test": int(len(X_te)),
    }

    seat_spec = export_model(seat_model)
    asp_spec = export_model(asp_model)

    # Verify the exported JSON reproduces sklearn exactly. If this drifts, the
    # browser would silently serve different numbers than the trained model.
    for name, model, spec in [("seats", seat_model, seat_spec), ("asp", asp_model, asp_spec)]:
        delta = np.max(np.abs(model.predict(X_te[:400]) - predict_json(spec, X_te[:400])))
        assert delta < 1e-6, f"{name} export mismatch: {delta}"
        print(f"  {name}: export verified (max delta {delta:.2e})")

    out = {
        "features": FEATURES,
        "capacity": CAPACITY,
        "metrics": metrics,
        "seat_model": seat_spec,
        "asp_model": asp_spec,
    }

    dest = pathlib.Path(__file__).resolve().parents[1] / "lib" / "model.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(out))

    print(f"\n  seats  MAE {metrics['seats']['mae']}  MAPE {metrics['seats']['mape']}%")
    print(f"  asp    MAE {metrics['asp']['mae']}  MAPE {metrics['asp']['mape']}%")
    print(f"\n  wrote {dest} ({dest.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
