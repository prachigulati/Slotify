
import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import "./Dashboard.css";

const API_URL = "http://localhost:5000/api/slots";

function Dashboard() {
  const navigate = useNavigate();

  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchSlots = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("slotifyToken");

      if (!token) {
        navigate("/login");
        return;
      }

      const response = await fetch(API_URL, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        localStorage.removeItem("slotifyToken");
        localStorage.removeItem("slotifyUser");
        navigate("/login");
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Unable to load parking slots.");
      }

      setSlots(data.slots || []);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchSlots();
  }, [fetchSlots]);

  const availableCount = slots.filter(
    (slot) => slot.status === "Available"
  ).length;

  const occupiedCount = slots.filter(
    (slot) => slot.status === "Occupied"
  ).length;

  const maintenanceCount = slots.filter(
    (slot) => slot.status === "Maintenance"
  ).length;

  const getStatusClass = (status) => {
    if (status === "Available") return "available";
    if (status === "Occupied") return "occupied";
    return "maintenance";
  };

  return (
    <main className="user-dashboard">
      <section className="dashboard-heading">
        <div>
          <span className="eyebrow">USER PORTAL</span>
          <h1>Find your parking spot.</h1>
          <p>
            Explore parking availability and reserve your space
            with Slotify.
          </p>
        </div>

        <button
          className="dashboard-refresh"
          onClick={fetchSlots}
          disabled={loading}
        >
          {loading ? "Loading..." : "↻ Refresh"}
        </button>
      </section>

      <section className="dashboard-stats">
        <div className="dashboard-stat">
          <span>Total Slots</span>
          <h2>{slots.length}</h2>
        </div>

        <div className="dashboard-stat">
          <span>Available</span>
          <h2 className="stat-available">{availableCount}</h2>
        </div>

        <div className="dashboard-stat">
          <span>Occupied</span>
          <h2 className="stat-occupied">{occupiedCount}</h2>
        </div>

        <div className="dashboard-stat">
          <span>Maintenance</span>
          <h2 className="stat-maintenance">{maintenanceCount}</h2>
        </div>
      </section>

      <section className="parking-section">
        <div className="parking-section-heading">
          <div>
            <span className="eyebrow">PARKING AREA</span>
            <h2>Available parking slots</h2>
          </div>

          <span className="slot-count">
            {slots.length} slots
          </span>
        </div>

        {loading ? (
          <div className="dashboard-message">
            Loading parking slots...
          </div>
        ) : error ? (
          <div className="dashboard-message dashboard-error">
            {error}
            <button onClick={fetchSlots}>Try again</button>
          </div>
        ) : slots.length === 0 ? (
          <div className="dashboard-message">
            No parking slots have been added yet.
          </div>
        ) : (
          <div className="parking-grid">
            {slots.map((slot) => (
              <article className="parking-card" key={slot._id}>
                <div className="parking-card-top">
                  <span className="parking-icon">P</span>

                  <span
                    className={`slot-status ${getStatusClass(slot.status)}`}
                  >
                    {slot.status}
                  </span>
                </div>

                <h3>{slot.slotNumber}</h3>

                <div className="parking-details">
                  <p>
                    <span>Zone</span>
                    <strong>{slot.zone || "—"}</strong>
                  </p>

                  <p>
                    <span>Type</span>
                    <strong>{slot.type || "Standard"}</strong>
                  </p>

                  <p>
                    <span>Price</span>
                    <strong>₹{slot.price ?? 0}/hr</strong>
                  </p>
                </div>

                <button
                  className="book-slot-btn"
                  disabled={slot.status !== "Available"}
                  onClick={() =>
                    navigate("/booking", {
                      state: { slotNumber: slot.slotNumber },
                    })
                  }
                >
                  {slot.status === "Available"
                    ? "Book Now →"
                    : slot.status === "Occupied"
                    ? "Currently Occupied"
                    : "Under Maintenance"}
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export default Dashboard;
