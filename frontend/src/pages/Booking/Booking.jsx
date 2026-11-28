
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import "./Booking.css";

const API_URL = "http://localhost:5000/api/bookings";

function getIndiaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function Booking() {
  const location = useLocation();
  const navigate = useNavigate();

  // Receive the selected slot and booking preferences from Dashboard.
  const {
    slotNumber,
    bookingDate: selectedDate,
    startTime: selectedStartTime,
    endTime: selectedEndTime,
  } = location.state || {};

  const [bookingDate, setBookingDate] = useState(
    selectedDate || getIndiaDate()
  );

  const [startTime, setStartTime] = useState(
    selectedStartTime || "10:00"
  );

  const [endTime, setEndTime] = useState(
    selectedEndTime || "11:00"
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);

  const handleBooking = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess(null);

    if (!slotNumber) {
      setError("Please select a parking slot from your dashboard.");
      return;
    }

    if (!bookingDate || !startTime || !endTime) {
      setError("Please fill in all booking details.");
      return;
    }

    if (startTime >= endTime) {
      setError("End time must be later than start time.");
      return;
    }

    if (bookingDate < getIndiaDate()) {
      setError("You cannot book a parking slot for a past date.");
      return;
    }

    const token = localStorage.getItem("slotifyToken");

    if (!token) {
      navigate("/login");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          slotId: slotNumber,
          bookingDate,
          startTime,
          endTime,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Booking failed.");
      }

      setSuccess(data.booking);
    } catch (err) {
      setError(err.message || "Unable to complete your booking.");
    } finally {
      setLoading(false);
    }
  };

  if (!slotNumber) {
    return (
      <main className="booking-page">
        <div className="booking-card">
          <h2>No parking slot selected</h2>
          <p>Please select an available parking slot first.</p>

          <Link to="/dashboard" className="booking-back-btn">
            Go to Dashboard
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="booking-page">
      <div className="booking-container">

        <Link to="/dashboard" className="booking-back">
          ← Back to Dashboard
        </Link>

        <div className="booking-card">
          <span className="booking-eyebrow">
            SLOTIFY RESERVATIONS
          </span>

          <h1>Reserve your parking spot.</h1>

          <p className="booking-description">
            Confirm your selected parking space, date and time.
          </p>

          <div className="selected-slot">
            <div className="selected-slot-icon">P</div>

            <div>
              <span>SELECTED PARKING SLOT</span>
              <h2>{slotNumber}</h2>
            </div>
          </div>

          {success ? (
            <div className="booking-success">
              <div className="success-icon">✓</div>

              <h2>Booking confirmed!</h2>

              <p>
                Your parking reservation has been created successfully.
              </p>

              <div className="booking-confirmation-details">
                <p>
                  <span>Booking ID</span>
                  <strong>{success._id}</strong>
                </p>

                <p>
                  <span>Parking Slot</span>
                  <strong>{success.slotId}</strong>
                </p>

                <p>
                  <span>Date</span>
                  <strong>{success.bookingDate}</strong>
                </p>

                <p>
                  <span>Time</span>
                  <strong>
                    {success.startTime} – {success.endTime}
                  </strong>
                </p>

                <p>
                  <span>Status</span>
                  <strong>{success.status}</strong>
                </p>
              </div>

              <Link to="/dashboard" className="booking-submit">
                Back to Dashboard
              </Link>
            </div>
          ) : (
            <form onSubmit={handleBooking}>
              <div className="booking-form-group">
                <label htmlFor="bookingDate">
                  Booking Date
                </label>

                <input
                  type="date"
                  id="bookingDate"
                  value={bookingDate}
                  min={getIndiaDate()}
                  onChange={(e) => setBookingDate(e.target.value)}
                  required
                />
              </div>

              <div className="booking-time-grid">
                <div className="booking-form-group">
                  <label htmlFor="startTime">
                    Start Time
                  </label>

                  <input
                    type="time"
                    id="startTime"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    required
                  />
                </div>

                <div className="booking-form-group">
                  <label htmlFor="endTime">
                    End Time
                  </label>

                  <input
                    type="time"
                    id="endTime"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    required
                  />
                </div>
              </div>

              {error && (
                <p className="booking-error">{error}</p>
              )}

              <button
                type="submit"
                className="booking-submit"
                disabled={loading}
              >
                {loading
                  ? "Confirming Booking..."
                  : "Confirm Booking →"}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}

export default Booking;
