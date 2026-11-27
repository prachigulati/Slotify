
import { Link } from "react-router-dom";
import "./About.css";

function About() {
  return (
    <main className="about-page">

      {/* HERO SECTION */}
      <section className="about-hero">
        <div className="about-hero-heading">
          <span className="about-eyebrow">GET TO KNOW US</span>

          <h1>About Slotify</h1>

          <h2>
            The future of <span>urban parking.</span>
          </h2>

          <p>
            We believe finding a parking space should be simple.
            Slotify brings convenience, clarity and a smarter
            parking experience together.
          </p>
        </div>

        <div className="about-visual">

          <div className="parking-pass">
            <div className="pass-top">
              <span className="pass-logo">P</span>
              <span>SLOTIFY / PARKING PASS</span>
            </div>

            <div className="pass-main">
              <span>YOUR SPACE.</span>
              <h3>Park with purpose.</h3>
            </div>

            <div className="pass-bottom">
              <span>SMART PARKING EXPERIENCE</span>
              <span>SLT—001</span>
            </div>
          </div>

          <div className="manifesto-card">
            <span>OUR MANIFESTO</span>
            <h3>
              Less searching.
              <br />
              More living.
            </h3>
            <p>
              Making every parking experience a little more effortless.
            </p>
          </div>

        </div>
      </section>

      {/* CORE PILLARS */}
      <section className="about-pillars">
        <div className="about-section-heading">
          <span className="about-eyebrow">WHAT DRIVES US</span>
          <h2>Built around a better parking experience.</h2>
          <p>
            Every part of Slotify is designed with convenience,
            visibility and trust in mind.
          </p>
        </div>

        <div className="pillar-grid">

          <article className="pillar-card">
            <span className="pillar-number">01</span>
            <div className="pillar-icon">⌖</div>
            <h3>Real-Time Spatial Visibility</h3>
            <p>
              Make informed parking decisions with a clearer view
              of parking availability and slot information.
            </p>
          </article>

          <article className="pillar-card">
            <span className="pillar-number">02</span>
            <div className="pillar-icon">◇</div>
            <h3>Security & Trust</h3>
            <p>
              We put responsible access, secure authentication
              and protection of user information at the heart
              of the experience.
            </p>
          </article>

          <article className="pillar-card">
            <span className="pillar-number">03</span>
            <div className="pillar-icon">↗</div>
            <h3>Driver & Facility Centricity</h3>
            <p>
              A convenient experience for drivers and practical
              management tools for parking administrators.
            </p>
          </article>

        </div>
      </section>

      {/* PRESS / VISION SECTION */}
      <section className="about-press">
        <div className="press-content">
          <span className="about-eyebrow">A DIFFERENT WAY TO PARK</span>
          <h2>
            Technology should make everyday journeys simpler.
          </h2>
          <p>
            We are building Slotify around a straightforward idea:
            give drivers a better way to find and manage parking,
            while making parking operations easier to manage.
          </p>
        </div>

        <div className="press-visual">
          <div className="press-visual-top">
            <span>SLOTIFY</span>
            <span>OUR VISION</span>
          </div>

          <div className="press-visual-center">
            <span>01 / 03</span>
            <h3>
              A smarter
              <br />
              way forward.
            </h3>
          </div>

          <div className="press-visual-bottom">
            Designed for everyday mobility.
          </div>
        </div>
      </section>

      {/* WE CARE SECTION */}
      <section className="about-care">
        <div className="care-heading">
          <span className="about-eyebrow">PEOPLE FIRST</span>
          <h2>We care about the little things.</h2>
        </div>

        <div className="care-content">
          <p>
            A parking experience is more than just a space.
            It is about saving time, reducing uncertainty and
            helping people get where they need to be.
          </p>

          <p>
            That's why we focus on making the experience intuitive
            for drivers and manageable for facility administrators.
            Every detail should serve a purpose.
          </p>

          <Link to="/booking" className="about-text-link">
            Experience Slotify <span>↗</span>
          </Link>
        </div>
      </section>

      {/* BOOKING CTA */}
      <section className="about-cta">
        <span className="about-eyebrow">YOUR NEXT STOP</span>
        <h2>Let's make parking effortless.</h2>
        <p>
          Spend less time looking for parking and more time
          doing what matters.
        </p>

        <Link to="/booking" className="btn">
          Reserve a bay <span>↗</span>
        </Link>
      </section>

    </main>
  );
}

export default About;
