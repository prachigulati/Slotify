
import { Link, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import "./Navbar.css";

function Navbar() {
  const navigate = useNavigate();

  const getUser = () => {
    try {
      return JSON.parse(localStorage.getItem("slotifyUser"));
    } catch {
      return null;
    }
  };

  const [user, setUser] = useState(getUser);

  useEffect(() => {
    const updateUser = () => {
      setUser(getUser());
    };

    window.addEventListener("slotifyAuthChanged", updateUser);
    window.addEventListener("storage", updateUser);

    return () => {
      window.removeEventListener("slotifyAuthChanged", updateUser);
      window.removeEventListener("storage", updateUser);
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("slotifyToken");
    localStorage.removeItem("slotifyUser");

    setUser(null);
    window.dispatchEvent(new Event("slotifyAuthChanged"));

    navigate("/");
  };

  // Shared navigation for Live Map and Reserve a bay.
  const handleDashboardNavigation = (e) => {
    e.preventDefault();

    if (!user || !localStorage.getItem("slotifyToken")) {
      navigate("/login");
      return;
    }

    if (user.role === "admin") {
      navigate("/admin");
    } else {
      navigate("/dashboard");
    }
  };

  return (
    <header className="site-header">
      <div className="navbar-inner">

        <Link to="/" className="logo">
          <span>P</span> Slotify
        </Link>

        <nav className="navbar-links">
          <a href="/#how-it-works">How it works</a>

          <a href="/dashboard" onClick={handleDashboardNavigation}>
            Live Map
          </a>

          <Link to="/about">About</Link>
        </nav>

        <div className="navbar-actions">
          {!user ? (
            <>
              <Link to="/login" className="btn btn-outline">
                Login
              </Link>

              <a
                href="/login"
                className="btn"
                onClick={handleDashboardNavigation}
              >
                Reserve a bay
              </a>
            </>
          ) : (
            <>
              {user.role === "admin" ? (
                <Link to="/admin" className="btn btn-outline">
                  Admin Dashboard
                </Link>
              ) : (
                <>
                  <Link to="/dashboard" className="btn btn-outline">
                    {user.name}
                  </Link>

                  <Link to="/my-bookings" className="btn btn-outline">
                    My Bookings
                  </Link>
                </>
              )}

              <a
                href="/dashboard"
                className="btn"
                onClick={handleDashboardNavigation}
              >
                Reserve a bay
              </a>

              <button
                type="button"
                className="btn logout-btn"
                onClick={handleLogout}
              >
                Logout
              </button>
            </>
          )}
        </div>

      </div>
    </header>
  );
}

export default Navbar;
