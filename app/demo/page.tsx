import Link from "next/link";
import Explorer from "@/components/Explorer";

export const metadata = {
  title: "Demo — Yield Copilot",
  description:
    "Interactive seat-demand and fare model. Gradient-boosted trees evaluated live in the browser.",
};

export default function DemoPage() {
  return (
    <>
      <nav className="nav">
        <div className="wrap nav-inner">
          <Link href="/" className="nav-mark">
            yield<b>.</b>
          </Link>
          <div className="nav-links">
            <Link href="/">Overview</Link>
          </div>
          <Link className="nav-cta" href="/">
            ← Back
          </Link>
        </div>
      </nav>

      <main className="wrap" style={{ paddingTop: 40, paddingBottom: 80 }}>
        <div style={{ marginBottom: 28, maxWidth: "58ch" }}>
          <span className="eyebrow">Live model</span>
          <h1
            style={{
              fontFamily: "var(--font-display)",
              fontSize: "clamp(28px, 4.5vw, 44px)",
              fontWeight: 600,
              letterSpacing: "-0.025em",
              lineHeight: 1.05,
              margin: "16px 0 0",
            }}
          >
            Price a departure.
          </h1>
          <p style={{ color: "var(--ink-soft)", marginTop: 14, fontSize: 16.5 }}>
            Set the scenario, then drag the fare. Seats, ASP, and revenue recompute on
            every frame — 280 gradient-boosted trees, evaluated in your browser.
          </p>
        </div>

        <div className="banner">
          <b>Synthetic data.</b> This model is trained on generated booking snapshots,
          not on any company&apos;s real data. The numbers are realistic in shape and
          meaningless in fact — the point is the method, not the figures.
        </div>

        <Explorer />
      </main>
    </>
  );
}
