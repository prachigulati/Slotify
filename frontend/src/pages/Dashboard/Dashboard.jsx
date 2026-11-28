
import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import "./Dashboard.css";

const API_URL = "http://localhost:5000/api/slots";

const getIndiaDate = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

const getIndiaTime = () =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());

const addDays = (date, days) => {
  const result = new Date(`${date}T00:00:00.000Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
};

const getDuration = (start, end) => {
  const [startHour, startMinute] = start.split(":").map(Number);
  const [endHour, endMinute] = end.split(":").map(Number);

  return endHour * 60 + endMinute - (startHour * 60 + startMinute);
};

function Dashboard() {
  const navigate = useNavigate();

  const today = getIndiaDate();

  const [slots, setSlots] = useState([]);
  const [totalSlots, setTotalSlots] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedDate, setSelectedDate] = useState(
    addDays(today, 1)
  );
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("11:00");

  const duration = getDuration(startTime, endTime);

  const selectionError = (() => {
    if (!selectedDate) {
      return "Please select a booking date.";
    }

    if (
      selectedDate < today ||
      selectedDate > addDays(today, 7)
    ) {
      return "Choose a date within the next 7 days.";
    }

    if (!startTime || !endTime || duration <= 0) {
      return "Please select a valid time range.";
    }

    if (duration < 30) {
      return "Minimum booking duration is 30 minutes.";
    }

    if (duration > 480) {
      return "Maximum booking duration is 8 hours.";
    }

    if (startTime < "06:00" || endTime > "23:00") {
      return "Parking is available between 6:00 AM and 11:00 PM.";
    }

    if (
      selectedDate === today &&
      startTime <= getIndiaTime()
    ) {
      return "Choose a future start time.";
    }

    return "";
  })();

  const fetchSlots = useCallback(
    async (signal) => {
      try {
        if (selectionError) {
          setSlots([]);
          setTotalSlots(0);
          setError(selectionError);
          setLoading(false);
          return;
        }

        setLoading(true);
        setError("");

        const token = localStorage.getItem("slotifyToken");

        if (!token) {
          navigate("/login");
          return;
        }

        const query = new URLSearchParams({
          date: selectedDate,
          startTime,
          endTime,
        });

        const response = await fetch(
          `${API_URL}/availability?${query.toString()}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal,
          }
        );

        const data = await response.json();

        if (response.status === 401 || response.status === 403) {
          localStorage.removeItem("slotifyToken");
          localStorage.removeItem("slotifyUser");
          navigate("/login");
          return;
        }

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to load parking spaces."
          );
        }

        setSlots(data.slots || []);
        setTotalSlots(data.totalSlots ?? data.slots?.length ?? 0);
      } catch (err) {
        if (err.name === "AbortError") return;

        setError(err.message || "Something went wrong.");
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [
      navigate,
      selectedDate,
      startTime,
      endTime,
      selectionError,
    ]
  );

  // Automatically refresh when the selected date or time changes.
  useEffect(() => {
    const controller = new AbortController();

    const timer = setTimeout(() => {
      fetchSlots(controller.signal);
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [fetchSlots]);

  // Display only slots that can actually be booked.
  const availableSlots = slots.filter(
    (slot) =>
      slot.available &&
      slot.status !== "Maintenance" &&
      slot.status !== "Occupied"
  );

  const formatDate = (date) => {
    if (!date) return "";

    return new Date(`${date}T00:00:00`).toLocaleDateString(
      "en-IN",
      {
        day: "numeric",
        month: "long",
        year: "numeric",
      }
    );
  };

  const formatTime = (time) => {
    if (!time) return "";

    const [hours, minutes] = time.split(":").map(Number);
    const period = hours >= 12 ? "PM" : "AM";
    const formattedHour = hours % 12 || 12;

    return `${formattedHour}:${String(minutes).padStart(2, "0")} ${period}`;
  };

  const handleBooking = (slot) => {
    navigate("/booking", {
      state: {
        slotNumber: slot.slotNumber,
        bookingDate: selectedDate,
        startTime,
        endTime,
      },
    });
  };

  return (
    <main className="user-dashboard">
      <div className="dashboard-container">

        {/* HERO SECTION */}
        <section className="dashboard-hero">
          <div className="hero-content">
            <span className="eyebrow">
              <span className="eyebrow-dot"></span>
              SLOTIFY USER PORTAL
            </span>

            <h1>
              Parking made
              <span> effortless.</span>
            </h1>

            <p>
              Find your perfect parking space. Choose your time,
              reserve your spot, and get on with your day.
            </p>
          </div>

          <div className="hero-decoration">
            <div className="hero-parking-symbol">P</div>
            <div className="hero-glow"></div>
          </div>
        </section>

        {/* BOOKING PREFERENCES */}
        <section className="booking-preferences">
          <div className="preferences-heading">
            <div>
              <span className="eyebrow">YOUR SCHEDULE</span>
              <h2>When do you need parking?</h2>
            </div>

            <span className="auto-update-label">
              <span className="live-dot"></span>
              Auto-updating
            </span>
          </div>

          <div className="preference-controls">
            <div className="preference-field">
              <label htmlFor="booking-date">
                <span className="field-icon">▦</span>
                DATE
              </label>

              <input
                id="booking-date"
                type="date"
                value={selectedDate}
                min={today}
                max={addDays(today, 7)}
                onChange={(event) =>
                  setSelectedDate(event.target.value)
                }
              />
            </div>

            <div className="preference-field">
              <label htmlFor="start-time">
                <span className="field-icon">◷</span>
                FROM
              </label>

              <input
                id="start-time"
                type="time"
                value={startTime}
                onChange={(event) =>
                  setStartTime(event.target.value)
                }
              />
            </div>

            <div className="preference-field">
              <label htmlFor="end-time">
                <span className="field-icon">◷</span>
                UNTIL
              </label>

              <input
                id="end-time"
                type="time"
                value={endTime}
                onChange={(event) =>
                  setEndTime(event.target.value)
                }
              />
            </div>
          </div>

          {selectionError && (
            <p className="selection-error">
              {selectionError}
            </p>
          )}

          <div className="preference-footer">
            <span>
              Showing spaces for{" "}
              <strong>{formatDate(selectedDate)}</strong>
            </span>

            <span>
              {formatTime(startTime)} – {formatTime(endTime)}
            </span>
          </div>
        </section>

        {/* AVAILABILITY SUMMARY */}
        <section className="dashboard-summary">
          <div className="summary-card summary-primary">
            <div className="summary-icon">P</div>
            <div>
              <span>Available spaces</span>
              <h2>{loading ? "—" : availableSlots.length}</h2>
            </div>
          </div>

          <div className="summary-card">
            <div className="summary-icon summary-icon-blue">▦</div>
            <div>
              <span>Total parking spaces</span>
              <h2>{loading ? "—" : totalSlots}</h2>
            </div>
          </div>

          <div className="summary-card">
            <div className="summary-icon summary-icon-green">◷</div>
            <div>
              <span>Booking duration</span>
              <h2>
                {duration > 0
                  ? `${Math.floor(duration / 60)}h ${duration % 60}m`
                  : "—"}
              </h2>
            </div>
          </div>
        </section>

        {/* AVAILABLE PARKING SPACES */}
        <section className="parking-section">
          <div className="parking-section-heading">
            <div>
              <span className="eyebrow">FIND YOUR SPACE</span>
              <h2>Available parking</h2>
              <p>
                Choose a space and reserve it in seconds.
              </p>
            </div>

            <span className="available-count">
              {loading ? "Updating..." : `${availableSlots.length} spaces`}
            </span>
          </div>

          {loading ? (
            <div className="dashboard-message">
              <div className="loading-spinner"></div>
              <p>Finding available parking spaces...</p>
            </div>
          ) : error ? (
            <div className="dashboard-message dashboard-error">
              <span className="empty-icon">!</span>
              <h3>Unable to load parking spaces</h3>
              <p>{error}</p>
              <button
                onClick={() => fetchSlots(new AbortController().signal)}
              >
                Try again
              </button>
            </div>
          ) : availableSlots.length === 0 ? (
            <div className="dashboard-message empty-state">
              <div className="empty-icon">P</div>
              <h3>No spaces available right now</h3>
              <p>
                There are no bookable spaces for this time.
                Try selecting a different date or time.
              </p>
            </div>
          ) : (
            <div className="parking-grid">
              {availableSlots.map((slot) => (
                <article
                  className="parking-card"
                  key={slot.slotNumber}
                >
                  <div className="parking-card-top">
                    <div className="parking-icon">P</div>

                    <span className="slot-status">
                      <span className="status-dot"></span>
                      Available
                    </span>
                  </div>

                  <div className="parking-card-title">
                    <div>
                      <span className="slot-label">PARKING SPACE</span>
                      <h3>{slot.slotNumber}</h3>
                    </div>

                    <div className="slot-price">
                      <strong>
                        ₹{Number(slot.price ?? 0).toLocaleString("en-IN")}
                      </strong>
                      <span>/ hour</span>
                    </div>
                  </div>

                  <div className="parking-details">
                    <div>
                      <span>Zone</span>
                      <strong>{slot.zone || "—"}</strong>
                    </div>

                    <div>
                      <span>Type</span>
                      <strong>{slot.type || "Standard"}</strong>
                    </div>
                  </div>

                  <button
                    className="book-slot-btn"
                    onClick={() => handleBooking(slot)}
                  >
                    Reserve this space
                    <span>→</span>
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>

        <footer className="dashboard-footer">
          <span>© Slotify · Smart parking, simplified.</span>
          <span>
            Availability is checked automatically for your selected time.
          </span>
        </footer>

      </div>
    </main>
  );
}

export default Dashboard;
