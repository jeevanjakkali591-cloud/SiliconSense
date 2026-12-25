import React from "react";
import "./LandingPage.css";

export default function LandingPage() {
  return (
    <main className="silicon-landing">

      <nav className="silicon-nav">
        <div className="silicon-logo">
          <span>⬡</span> SILICONSENSE
        </div>

        <div className="nav-status">
          AI CHIP INTELLIGENCE
          <span className="status-dot"></span>
        </div>
      </nav>

      <section className="landing-content">

        <div className="landing-text">
          <div className="eyebrow">
            NEXT GENERATION VLSI INTELLIGENCE
          </div>

          <h1>
            INTELLIGENCE
            <br />
            MEETS <span>SILICON.</span>
          </h1>

          <p>
            Explore the future of intelligent chip design.
            Discover how artificial intelligence transforms
            approximate multiplier analysis and VLSI optimization.
          </p>

          <button
            className="explore-button"
            onClick={() => {
              window.location.href = "/platform";
            }}
          >
            EXPLORE PLATFORM <span>→</span>
          </button>

          <div className="landing-footer">
            <span>AI POWERED</span>
            <span>VLSI ANALYSIS</span>
            <span>8-BIT MULTIPLIER</span>
          </div>
        </div>

        <div className="chip-scene">

          <div className="brain">
            <div className="brain-core">AI</div>
            <div className="brain-ring ring-one"></div>
            <div className="brain-ring ring-two"></div>
            <div className="brain-ring ring-three"></div>
          </div>

          <div className="energy-line"></div>

          <div className="processor">
            <div className="chip-top">
              <span>SILICON</span>
              <strong>AI</strong>
              <small>PROCESSOR</small>
            </div>

            <div className="chip-pins"></div>
          </div>

          <div className="chip-caption">
            INTELLIGENT PROCESSING UNIT
          </div>

        </div>

      </section>

      <div className="landing-bottom">
        <span>DESIGNED FOR THE FUTURE OF COMPUTING</span>
        <span>01 / 04</span>
      </div>

    </main>
  );
}