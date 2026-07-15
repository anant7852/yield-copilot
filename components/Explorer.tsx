"use client";

import { useMemo, useState } from "react";
import {
  predict,
  priceSweep,
  bookingCurve,
  CAPACITY,
  METRICS,
  type Scenario,
} from "@/lib/predict";

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TIERS = ["Thin", "Light", "Mid", "Busy", "Trunk"];

const inr = (n: number) =>
  "₹" + Math.round(n).toLocaleString("en-IN");

export default function Explorer() {
  const [s, setS] = useState<Scenario>({
    leadTimeDays: 7,
    dayOfWeek: 4,
    isHolidayPeriod: 0,
    routeTier: 4,
    priceIndex: 1.0,
    competitorIndex: 1.0,
  });

  const set = <K extends keyof Scenario>(k: K, v: Scenario[K]) =>
    setS((prev) => ({ ...prev, [k]: v }));

  const now = useMemo(() => predict(s), [s]);
  const sweep = useMemo(() => priceSweep(s), [s]);
  const curve = useMemo(() => bookingCurve(s), [s]);

  const uplift = sweep.best.revenue - now.revenue;

  return (
    <div className="demo-grid">
      {/* ── controls ─────────────────────────────────────────── */}
      <div>
        <div className="panel">
          <p className="panel-title">Scenario</p>

          <div className="ctrl">
            <div className="ctrl-row">
              <label className="ctrl-label" htmlFor="lead">
                Days to departure
              </label>
              <span className="ctrl-val">{s.leadTimeDays}d</span>
            </div>
            <input
              id="lead"
              type="range"
              min={0}
              max={30}
              step={1}
              value={s.leadTimeDays}
              onChange={(e) => set("leadTimeDays", +e.target.value)}
            />
          </div>

          <div className="ctrl">
            <div className="ctrl-row">
              <span className="ctrl-label">Departure day</span>
            </div>
            <div className="seg" role="group" aria-label="Departure day">
              {DOW.map((d, i) => (
                <button
                  key={d}
                  aria-pressed={s.dayOfWeek === i}
                  onClick={() => set("dayOfWeek", i)}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="ctrl">
            <div className="ctrl-row">
              <span className="ctrl-label">Route tier</span>
              <span className="ctrl-val">{TIERS[s.routeTier - 1]}</span>
            </div>
            <div className="seg" role="group" aria-label="Route tier">
              {TIERS.map((t, i) => (
                <button
                  key={t}
                  aria-pressed={s.routeTier === i + 1}
                  onClick={() => set("routeTier", i + 1)}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="ctrl">
            <div className="ctrl-row">
              <span className="ctrl-label">Holiday period</span>
            </div>
            <div className="seg" role="group" aria-label="Holiday period">
              <button
                aria-pressed={s.isHolidayPeriod === 0}
                onClick={() => set("isHolidayPeriod", 0)}
              >
                Normal
              </button>
              <button
                aria-pressed={s.isHolidayPeriod === 1}
                onClick={() => set("isHolidayPeriod", 1)}
              >
                Festival
              </button>
            </div>
          </div>
        </div>

        <div className="panel">
          <p className="panel-title">Pricing</p>

          <div className="ctrl">
            <div className="ctrl-row">
              <label className="ctrl-label" htmlFor="price">
                Our fare index
              </label>
              <span className="ctrl-val">{s.priceIndex.toFixed(2)}×</span>
            </div>
            <input
              id="price"
              type="range"
              min={0.7}
              max={1.4}
              step={0.01}
              value={s.priceIndex}
              onChange={(e) => set("priceIndex", +e.target.value)}
            />
          </div>

          <div className="ctrl">
            <div className="ctrl-row">
              <label className="ctrl-label" htmlFor="comp">
                Competitor fare index
              </label>
              <span className="ctrl-val">{s.competitorIndex.toFixed(2)}×</span>
            </div>
            <input
              id="comp"
              type="range"
              min={0.7}
              max={1.5}
              step={0.01}
              value={s.competitorIndex}
              onChange={(e) => set("competitorIndex", +e.target.value)}
            />
          </div>

          <p className="note">
            Fare index is relative to the route&apos;s baseline. <code>1.00×</code> is
            the baseline fare.
          </p>
        </div>
      </div>

      {/* ── outputs ──────────────────────────────────────────── */}
      <div>
        <div className="readout">
          <div>
            <div className="k">Seats sold</div>
            <div className="v blue">{now.seats.toFixed(1)}</div>
            <div className="note" style={{ marginTop: 2 }}>
              of {CAPACITY} · {(now.loadFactor * 100).toFixed(0)}% load
            </div>
          </div>
          <div>
            <div className="k">Avg selling price</div>
            <div className="v">{inr(now.asp)}</div>
            <div className="note" style={{ marginTop: 2 }}>per seat</div>
          </div>
          <div>
            <div className="k">Revenue</div>
            <div className="v">{inr(now.revenue)}</div>
            <div className="note" style={{ marginTop: 2 }}>seats × ASP</div>
          </div>
        </div>

        <div className="panel" style={{ marginTop: 16 }}>
          <p className="panel-title">Revenue vs. fare — where the money peaks</p>
          <SweepChart sweep={sweep} current={s.priceIndex} />
          <p className="note">
            {uplift > 1 ? (
              <>
                Model puts the revenue peak at{" "}
                <b style={{ color: "var(--ink)" }}>
                  {sweep.best.priceIndex.toFixed(2)}×
                </b>{" "}
                — about <b style={{ color: "var(--ink)" }}>{inr(uplift)}</b> above
                your current fare on this departure.
              </>
            ) : (
              <>
                You&apos;re within ~{inr(Math.abs(uplift))} of the model&apos;s revenue
                peak for this departure.
              </>
            )}
          </p>
        </div>

        <div className="panel">
          <p className="panel-title">Booking curve — same departure, every lead time</p>
          <CurveChart curve={curve} current={s.leadTimeDays} />
          <p className="note">
            Demand builds slowly then accelerates into departure. Move{" "}
            <b style={{ color: "var(--ink)" }}>days to departure</b> to walk the curve.
          </p>
        </div>

        <div className="panel">
          <p className="panel-title">Model card</p>
          <div className="note" style={{ marginTop: 0 }}>
            <p style={{ margin: "0 0 8px" }}>
              Two <code>GradientBoostingRegressor</code> ensembles (140 trees, depth 3),
              trained on {METRICS.n_train.toLocaleString()} synthetic booking snapshots
              and held out on {METRICS.n_test.toLocaleString()}.
            </p>
            <p style={{ margin: "0 0 8px" }}>
              <b style={{ color: "var(--ink)" }}>Seats:</b> MAE{" "}
              {METRICS.seats.mae} seats · MAPE {METRICS.seats.mape}%{" "}
              <span style={{ opacity: 0.75 }}>({METRICS.seats.mape_note})</span>
            </p>
            <p style={{ margin: "0 0 8px" }}>
              <b style={{ color: "var(--ink)" }}>ASP:</b> MAE ₹{METRICS.asp.mae} · MAPE{" "}
              {METRICS.asp.mape}% <span style={{ opacity: 0.75 }}>({METRICS.asp.mape_note})</span>
            </p>
            <p style={{ margin: 0 }}>
              MAE leads for seats because MAPE is unstable when the actual approaches
              zero — a 1-seat miss on a 1-seat departure is a 100% error but a trivial
              one. The trees are exported to JSON and evaluated in your browser;{" "}
              <code>train.py</code> asserts the export matches scikit-learn to 1e-6.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── charts ─────────────────────────────────────────────────── */

function SweepChart({
  sweep,
  current,
}: {
  sweep: ReturnType<typeof priceSweep>;
  current: number;
}) {
  const W = 640;
  const H = 220;
  const P = { t: 12, r: 14, b: 28, l: 46 };

  const pts = sweep.points;
  const maxRev = Math.max(...pts.map((p) => p.revenue)) * 1.08;
  const x = (pi: number) => P.l + ((pi - 0.7) / 0.7) * (W - P.l - P.r);
  const y = (r: number) => P.t + (1 - r / maxRev) * (H - P.t - P.b);

  const path = pts
    .map((p, i) => `${i === 0 ? "M" : "L"} ${x(p.priceIndex).toFixed(1)} ${y(p.revenue).toFixed(1)}`)
    .join(" ");
  const area = `${path} L ${x(1.4).toFixed(1)} ${y(0)} L ${x(0.7).toFixed(1)} ${y(0)} Z`;

  const cur = pts.reduce((a, b) =>
    Math.abs(b.priceIndex - current) < Math.abs(a.priceIndex - current) ? b : a
  );

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Revenue against fare index">
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <g key={f}>
          <line x1={P.l} x2={W - P.r} y1={y(maxRev * f)} y2={y(maxRev * f)} stroke="var(--line)" />
          <text x={P.l - 7} y={y(maxRev * f) + 3} textAnchor="end" fontSize="8.5" fontFamily="var(--font-mono)" fill="var(--ink-faint)">
            {"₹" + Math.round((maxRev * f) / 1000) + "k"}
          </text>
        </g>
      ))}
      {[0.7, 0.85, 1.0, 1.15, 1.4].map((pi) => (
        <text key={pi} x={x(pi)} y={H - 10} textAnchor="middle" fontSize="8.5" fontFamily="var(--font-mono)" fill="var(--ink-faint)">
          {pi.toFixed(2)}×
        </text>
      ))}

      <path d={area} fill="var(--blue-band)" />
      <path d={path} fill="none" stroke="var(--blue)" strokeWidth="2.25" strokeLinejoin="round" />

      {/* revenue-maximising point */}
      <line x1={x(sweep.best.priceIndex)} x2={x(sweep.best.priceIndex)} y1={P.t} y2={H - P.b} stroke="var(--amber)" strokeWidth="1.5" strokeDasharray="4 3" />
      <circle cx={x(sweep.best.priceIndex)} cy={y(sweep.best.revenue)} r="4.5" fill="var(--amber)" stroke="var(--paper-raised)" strokeWidth="2" />

      {/* where you are now */}
      <circle cx={x(cur.priceIndex)} cy={y(cur.revenue)} r="4" fill="var(--blue)" stroke="var(--paper-raised)" strokeWidth="2" />
    </svg>
  );
}

function CurveChart({
  curve,
  current,
}: {
  curve: ReturnType<typeof bookingCurve>;
  current: number;
}) {
  const W = 640;
  const H = 200;
  const P = { t: 12, r: 14, b: 28, l: 46 };

  const x = (lead: number) => P.l + ((30 - lead) / 30) * (W - P.l - P.r);
  const y = (s: number) => P.t + (1 - s / CAPACITY) * (H - P.t - P.b);

  const path = curve
    .map((p, i) => `${i === 0 ? "M" : "L"} ${x(p.lead).toFixed(1)} ${y(p.seats).toFixed(1)}`)
    .join(" ");

  const cur = curve.find((p) => p.lead === current) ?? curve[curve.length - 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Seats sold against days to departure">
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <g key={f}>
          <line x1={P.l} x2={W - P.r} y1={y(CAPACITY * f)} y2={y(CAPACITY * f)} stroke="var(--line)" />
          <text x={P.l - 7} y={y(CAPACITY * f) + 3} textAnchor="end" fontSize="8.5" fontFamily="var(--font-mono)" fill="var(--ink-faint)">
            {Math.round(CAPACITY * f)}
          </text>
        </g>
      ))}
      {[30, 21, 14, 7, 0].map((l) => (
        <text key={l} x={x(l)} y={H - 10} textAnchor="middle" fontSize="8.5" fontFamily="var(--font-mono)" fill="var(--ink-faint)">
          {l === 0 ? "dep" : `${l}d`}
        </text>
      ))}

      <path d={path} fill="none" stroke="var(--blue)" strokeWidth="2.25" strokeLinejoin="round" />
      <line x1={x(current)} x2={x(current)} y1={P.t} y2={H - P.b} stroke="var(--line-strong)" strokeWidth="1" />
      <circle cx={x(cur.lead)} cy={y(cur.seats)} r="4.5" fill="var(--amber)" stroke="var(--paper-raised)" strokeWidth="2" />
    </svg>
  );
}
