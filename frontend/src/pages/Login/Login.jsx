
import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import "./Login.css";

function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      const response = await fetch(
        "http://localhost:5000/api/auth/login",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email,
            password,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Login failed.");
      }

      // Save authentication details
      localStorage.setItem("slotifyToken", data.token);
      localStorage.setItem("slotifyUser", JSON.stringify(data.user));

      // Notify Navbar that the user has logged in
      window.dispatchEvent(new Event("slotifyAuthChanged"));

      // Redirect according to user role
      if (data.user.role === "admin") {
        navigate("/admin", { replace: true });
      } else {
        navigate("/dashboard", { replace: true });
      }

    } catch (err) {
      console.error("LOGIN ERROR:", err);

      setError(
        err.message === "Failed to fetch"
          ? "Unable to connect to the server. Please try again."
          : err.message
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-body">
      <div className="auth-card">

        <Link to="/" className="auth-logo">
          Slot<span>ify</span>
        </Link>

        <h2>Welcome back</h2>

        <p className="auth-sub">
          Please enter your credentials to access your portal.
        </p>

        <form onSubmit={handleLogin}>
          <div className="form-group">
            <label htmlFor="loginEmail">Email Address</label>

            <input
              type="email"
              id="loginEmail"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="user@gmail.com"
              autoComplete="email"
            />
          </div>

          <div className="form-group">
            <label htmlFor="loginPassword">Password</label>

            <input
              type="password"
              id="loginPassword"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="Your password"
              autoComplete="current-password"
            />
          </div>

          {error && (
            <p className="auth-error">{error}</p>
          )}

          <button
            type="submit"
            className="btn auth-submit"
            disabled={loading}
          >
            {loading ? "Logging in..." : "Log In"}
          </button>
        </form>

        <div className="auth-footer-text">
          Don't have an account?{" "}
          <Link to="/signup">Sign up</Link>
        </div>

      </div>
    </main>
  );
}

export default Login;
