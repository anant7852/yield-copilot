import Link from "next/link";
import { METRICS, CAPACITY } from "@/lib/predict";

// TODO: point these at your real links.
const PORTFOLIO = "https://your-portfolio.vercel.app";
const REPO = "https://github.com/your-username/yield-copilot";

export default function Landing() {
  return (
    <>
      <nav className="nav">
        <div className="wrap nav-inner">
          <Link href="/" className="nav-mark">
            yield<b>.</b>
          </Link>
          <div className="nav-links">
            <a href="#how">How it works</a>
            <a href={REPO} target="_blank" rel="noreferrer">
              Code
            </a>
            <a href={PORTFOLIO}>Portfolio</a>
          </div>
          <Link className="nav-cta" href="/demo">
            Open the demo →
          </Link>
        </div>
      </nav>

      <header className="hero">
        <div className="wrap">
          <span className="eyebrow">Demand &amp; price modelling</span>
          <h1 style={{ maxWidth: "16ch" }}>Yield Copilot</h1>
          <p className="tagline" style={{ maxWidth: "42ch" }}>
            Move the fare. Watch revenue move. A gradient-boosted demand and price
            model for intercity coach services — running entirely in your browser.
          </p>
          <p className="blurb">
            Pricing a seat is a forecasting problem: demand falls as fare rises, but
            revenue is the product of the two, so the best fare sits at a peak you
            can&apos;t eyeball. This finds it, per departure.
          </p>
          <div className="hero-cta">
            <Link className="btn btn-primary" href="/demo">
              Open the demo <span className="arrow">↗</span>
            </Link>
            <a className="btn" href={REPO} target="_blank" rel="noreferrer">
              Read the code
            </a>
          </div>
        </div>
      </header>

      <section className="metrics">
        <div className="metrics-grid">
          <div className="metric">
            <div className="val">
              <span className="accent">{METRICS.seats.mae}</span>
            </div>
            <div className="lab">MAE, seats sold</div>
            <div className="sub">out of {CAPACITY} · held-out set</div>
          </div>
          <div className="metric">
            <div className="val">
              <span className="accent">{METRICS.asp.mape}%</span>
            </div>
            <div className="lab">MAPE, average selling price</div>
            <div className="sub">₹{METRICS.asp.mae} mean absolute error</div>
          </div>
          <div className="metric">
            <div className="val">
              <span className="accent">280</span>
            </div>
            <div className="lab">trees evaluated per prediction</div>
            <div className="sub">two ensembles, in-browser</div>
          </div>
          <div className="metric">
            <div className="val">
              <span className="accent">0</span>
            </div>
            <div className="lab">servers, API keys, or cold starts</div>
            <div className="sub">static deploy, instant inference</div>
          </div>
        </div>
      </section>

      <section className="block" id="how">
        <div className="wrap">
          <div className="block-head">
            <span className="eyebrow">How it works</span>
            <h2>A real model, with no model server.</h2>
          </div>

          <div className="feat-grid">
            <div className="feat">
              <span className="num">01</span>
              <h3>Synthetic data, by design</h3>
              <p>
                Training rows come from a parametric generator encoding the obvious
                structure of coach demand — booking curves, weekend and festival lift,
                own- and cross-price elasticity. No company data touches this.
              </p>
            </div>
            <div className="feat">
              <span className="num">02</span>
              <h3>Gradient boosting, two targets</h3>
              <p>
                Seat demand and average selling price are modelled separately — they
                answer to different signals. Both are{" "}
                <code>GradientBoostingRegressor</code>, 140 trees at depth 3, validated
                on a held-out split.
              </p>
            </div>
            <div className="feat">
              <span className="num">03</span>
              <h3>Trees exported to JSON</h3>
              <p>
                Rather than host a Python service, the fitted ensembles are serialised
                to JSON. The training script asserts the export reproduces
                scikit-learn&apos;s own predictions to within 1e-6.
              </p>
            </div>
            <div className="feat">
              <span className="num">04</span>
              <h3>Inference in the browser</h3>
              <p>
                280 trees are walked in TypeScript on every slider move. That&apos;s
                genuine inference — not cached results — which is why the fare sweep
                recomputes instantly as you drag.
              </p>
            </div>
          </div>

          <p className="note" style={{ maxWidth: "62ch", marginTop: 24 }}>
            The tradeoff worth naming: this architecture works because gradient-boosted
            trees are small and cheap to evaluate. A transformer wouldn&apos;t fit — that
            genuinely needs a model server. Picking the deployment to match the model is
            the point.
          </p>
        </div>
      </section>

      <footer className="footer">
        <div className="wrap">
          <span className="eyebrow" style={{ color: "rgba(245,246,248,0.6)" }}>
            About
          </span>
          <h2 style={{ marginTop: 18, maxWidth: "20ch" }}>
            Built as a portfolio project.
          </h2>
          <p
            style={{
              color: "rgba(245,246,248,0.7)",
              maxWidth: "56ch",
              marginTop: 18,
              fontSize: 15.5,
            }}
          >
            The modelling approach mirrors production forecasting work I&apos;ve done on
            real intercity coach data. This public version is rebuilt end-to-end on
            synthetic data so the whole pipeline — generator, training, export,
            inference — can be read in the open.
          </p>
          <div className="footer-links">
            <a href={PORTFOLIO}>Portfolio</a>
            <a href={REPO} target="_blank" rel="noreferrer">
              Source code
            </a>
            <Link href="/demo">Demo</Link>
          </div>
          <div className="footer-base">
            <span>Synthetic data · no proprietary information</span>
            <span>Next.js · scikit-learn · deployed on Vercel</span>
          </div>
        </div>
      </footer>
    </>
  );
}
