
import { Link } from "react-router-dom";
import "./Footer.css";

function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-container">

        <div className="footer-brand">
          <Link to="/" className="footer-logo">
            <span>P</span> Slotify
          </Link>

          <p>
            Park smarter. Zero hassle.
            Making urban parking simpler and more accessible.
          </p>
        </div>

        <div className="footer-column">
          <h4>Explore</h4>
          <Link to="/">Home</Link>
          <a href="/#how-it-works">How it works</a>
          <a href="/#solutions">Solutions</a>
          <a href="/#rates">Rates</a>
        </div>

        <div className="footer-column">
          <h4>Account</h4>
          <Link to="/login">Login</Link>
          <Link to="/signup">Create account</Link>
          <Link to="/booking">Reserve a bay</Link>
          <Link to="/dashboard">Dashboard</Link>
        </div>

        <div className="footer-column">
          <h4>Support</h4>
          <a href="mailto:support@slotify.com">Contact us</a>
          <a href="/#documentation">Documentation</a>
          <Link to="/about">About Slotify</Link>
        </div>

      </div>

      <div className="footer-bottom">
        <p>© {new Date().getFullYear()} Slotify. All rights reserved.</p>

        <div>
          <a href="#privacy">Privacy Policy</a>
          <a href="#terms">Terms of Service</a>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
