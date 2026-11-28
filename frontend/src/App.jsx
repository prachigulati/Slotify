
import { Routes, Route } from "react-router-dom";

import Navbar from "./components/Navbar/Navbar";
import Footer from "./components/Footer/Footer";

import About from "./pages/About/About";
import Login from "./pages/Login/Login";
import Signup from "./pages/Signup/Signup";
import Admin from "./pages/Admin/Admin";
import Dashboard from "./pages/DashBoard/Dashboard";
import Booking from "./pages/Booking/Booking";
import QRScanner from "./pages/Admin/QRScanner";
import MyBookings from "./pages/Booking/MyBookings";

import "./App.css";

function Home() {
  return (
    <>
      {/* HERO SECTION */}
      <section className="hero">
        <div className="hero-content">
          <span className="eyebrow">SMART PARKING. SIMPLIFIED.</span>

          <h1>
            The future of <span>urban parking.</span>
          </h1>

          <p>
            Find your perfect parking spot, book it in seconds,
            and get on with your day. Parking has never been this simple.
          </p>

          <div className="hero-actions">
            <a href="/booking" className="btn">
              Reserve a bay
            </a>

            <a href="#solutions" className="btn btn-outline">
              Explore Slotify
            </a>
          </div>
        </div>

        <div className="hero-image-wrapper">
          <div className="hero-image-bg"></div>
        </div>
      </section>

      {/* SOLUTIONS SECTION */}
      <section id="solutions" className="section">
        <div className="section-header">
          <span className="eyebrow">WHY SLOTIFY</span>
          <h2>Parking that works for you.</h2>
          <p>
            Everything you need for a smoother parking experience.
          </p>
        </div>

        <div className="grid-3">
          <div className="card">
            <div className="card-icon">⌖</div>
            <h3>Find a parking spot</h3>
            <p>
              Explore available parking spaces and choose
              a spot that works for you.
            </p>
          </div>

          <div className="card">
            <div className="card-icon">✓</div>
            <h3>Book with ease</h3>
            <p>
              Reserve your parking slot through a simple
              and convenient booking experience.
            </p>
          </div>

          <div className="card">
            <div className="card-icon">▦</div>
            <h3>Manage your bookings</h3>
            <p>
              Keep track of your reservations and manage
              your parking activity in one place.
            </p>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS SECTION */}
      <section id="how-it-works" className="section">
        <div className="section-header">
          <span className="eyebrow">HOW IT WORKS</span>
          <h2>Three steps. Zero hassle.</h2>
          <p>
            Getting a parking spot should be the easiest part
            of your journey.
          </p>
        </div>

        <div className="steps-grid">
          <div className="step-card">
            <span>01</span>
            <h3>Find</h3>
            <p>Browse available parking slots.</p>
          </div>

          <div className="step-card">
            <span>02</span>
            <h3>Book</h3>
            <p>Select your slot and confirm your booking.</p>
          </div>

          <div className="step-card">
            <span>03</span>
            <h3>Park</h3>
            <p>Arrive and enjoy a hassle-free experience.</p>
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="cta-banner">
        <span className="eyebrow">READY TO GET STARTED?</span>
        <h2>Ready to park smarter?</h2>
        <p>
          Your next parking experience starts with Slotify.
        </p>

        <a href="/booking" className="btn">
          Reserve a bay
        </a>
      </section>
    </>
  );
}

function ComingSoon({ title }) {
  return (
    <div className="dashboard-page">
      <h1>{title}</h1>
      <p>This page will be implemented soon.</p>
    </div>
  );
}

function App() {
  return (
    <>
      <Navbar />

      <Routes>
        <Route path="/" element={<Home />} />

        <Route path="/about" element={<About />} />

        <Route path="/login" element={<Login />} />

        <Route path="/signup" element={<Signup />} />

        <Route path="/booking" element={<Booking />} />

        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/my-bookings" element={<MyBookings />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/admin/qr-scanner" element={<QRScanner />} />
        <Route
          path="*"
          element={<ComingSoon title="Page not found" />}
        />
      </Routes>

      <Footer />
    </>
  );
}

export default App;
