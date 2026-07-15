// In-browser inference for the gradient-boosted ensembles trained by
// scripts/train.py. No server, no API: the trees ship as JSON and are
// evaluated here.
//
// A GradientBoostingRegressor predicts:
//     init + learning_rate * Σ tree_i(x)
// Each tree is a flat array-of-nodes; -1 in `l` marks a leaf. train.py asserts
// that this traversal reproduces sklearn's own predict() to within 1e-6.

import modelData from "./model.json";

type Tree = {
  l: number[]; // left child per node (-1 = leaf)
  r: number[]; // right child per node
  f: number[]; // split feature index
  t: number[]; // split threshold
  v: number[]; // leaf value
};

type Ensemble = { init: number; lr: number; trees: Tree[] };

type ModelFile = {
  features: string[];
  capacity: number;
  metrics: {
    seats: { mae: number; mape: number; mape_note: string };
    asp: { mae: number; mape: number; mape_note: string };
    n_train: number;
    n_test: number;
  };
  seat_model: Ensemble;
  asp_model: Ensemble;
};

const model = modelData as ModelFile;

export const FEATURES = model.features;
export const CAPACITY = model.capacity;
export const METRICS = model.metrics;

export type Scenario = {
  leadTimeDays: number;
  dayOfWeek: number;
  isHolidayPeriod: number;
  routeTier: number;
  priceIndex: number;
  competitorIndex: number;
};

// Order must match FEATURES in train.py.
function toVector(s: Scenario): number[] {
  return [
    s.leadTimeDays,
    s.dayOfWeek,
    s.isHolidayPeriod,
    s.routeTier,
    s.priceIndex,
    s.competitorIndex,
  ];
}

function walk(tree: Tree, x: number[]): number {
  let node = 0;
  while (tree.l[node] !== -1) {
    node = x[tree.f[node]] <= tree.t[node] ? tree.l[node] : tree.r[node];
  }
  return tree.v[node];
}

function run(ensemble: Ensemble, x: number[]): number {
  let sum = 0;
  for (const tree of ensemble.trees) sum += walk(tree, x);
  return ensemble.init + ensemble.lr * sum;
}

export type Prediction = {
  seats: number;
  asp: number;
  revenue: number;
  loadFactor: number;
};

export function predict(s: Scenario): Prediction {
  const x = toVector(s);
  const seats = Math.max(0, Math.min(CAPACITY, run(model.seat_model, x)));
  const asp = Math.max(0, run(model.asp_model, x));
  return {
    seats,
    asp,
    revenue: seats * asp,
    loadFactor: seats / CAPACITY,
  };
}

// Sweep price to find the revenue-maximising fare for a scenario. This is the
// point of the model: demand alone doesn't set price, revenue does.
export function priceSweep(s: Scenario, steps = 36) {
  const lo = 0.7;
  const hi = 1.4;
  const points = [];
  for (let i = 0; i < steps; i++) {
    const priceIndex = lo + ((hi - lo) * i) / (steps - 1);
    const p = predict({ ...s, priceIndex });
    points.push({ priceIndex, ...p });
  }
  const best = points.reduce((a, b) => (b.revenue > a.revenue ? b : a));
  return { points, best };
}

// Forecast the booking curve: how the same departure looks at each lead time.
export function bookingCurve(s: Scenario) {
  const points = [];
  for (let lead = 30; lead >= 0; lead--) {
    const p = predict({ ...s, leadTimeDays: lead });
    points.push({ lead, ...p });
  }
  return points;
}
