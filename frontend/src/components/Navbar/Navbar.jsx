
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

  return (
    <header className="site-header">
      <div className="navbar-inner">
        <Link to="/" className="logo">
          <span>P</span> Slotify
        </Link>

        <nav className="navbar-links">
          <a href="/#how-it-works">How it works</a>
          <a href="/#live-map">Live Map</a>
          <a href="/#solutions">Solutions</a>
          <a href="/#rates">Rates</a>
          <Link to="/about">About</Link>
          <a href="/#documentation">Documentation</a>
        </nav>

        <div className="navbar-actions">
          {!user ? (
            <>
              <Link to="/login" className="btn btn-outline">
                Login
              </Link>

              <Link to="/booking" className="btn">
                Reserve a bay
              </Link>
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

                  <Link to="/booking" className="btn">
                    Reserve a bay
                  </Link>
                </>
              )}

              <button
                type="button"
                className="btn"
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
