
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import QRCode from "qrcode";
import "./MyBookings.css";

const API_URL = "http://localhost:5000/api/bookings";

function formatDate(date) {
  if (!date) return "—";

  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function MyBookings() {
  const navigate = useNavigate();

  const [bookings, setBookings] = useState([]);
  const [qrData, setQrData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [qrLoading, setQrLoading] = useState(false);
  const [downloadLoading, setDownloadLoading] = useState(false);
  const [error, setError] = useState("");

  const token = localStorage.getItem("slotifyToken");

  useEffect(() => {
    const fetchBookings = async () => {
      if (!token) {
        navigate("/login");
        return;
      }

      try {
        const response = await fetch(`${API_URL}/mine`, {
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
          throw new Error(data.message || "Unable to load bookings.");
        }

        setBookings(Array.isArray(data) ? data : data.bookings || []);
      } catch (err) {
        setError(err.message || "Unable to fetch your bookings.");
      } finally {
        setLoading(false);
      }
    };

    fetchBookings();
  }, [navigate, token]);

  const handleViewQR = async (bookingId) => {
    try {
      setQrLoading(true);
      setError("");
      setQrData(null);

      const response = await fetch(`${API_URL}/${bookingId}/qr`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to generate QR code.");
      }

      setQrData({
        ...data,
        bookingId,
      });
    } catch (err) {
      setError(err.message || "Unable to generate QR code.");
    } finally {
      setQrLoading(false);
    }
  };

  const handleDownloadQR = async () => {
    if (!qrData?.qrToken) {
      setError("QR token is missing. Please reopen your booking QR.");
      return;
    }

    try {
      setDownloadLoading(true);
      setError("");

      const highResolutionQR = await QRCode.toDataURL(qrData.qrToken, {
        errorCorrectionLevel: "H",
        type: "image/png",
        width: 1200,
        margin: 4,
        color: {
          dark: "#000000",
          light: "#FFFFFF",
        },
      });

      const link = document.createElement("a");
      link.href = highResolutionQR;
      link.download = `Slotify-Booking-${qrData.bookingId}.png`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      setError("Unable to download the QR code. Please try again.");
      console.error("QR download error:", err);
    } finally {
      setDownloadLoading(false);
    }
  };

  const closeQR = () => {
    setQrData(null);
  };

  if (loading) {
    return (
      <main className="my-bookings-page">
        <div className="my-bookings-loading">Loading your bookings...</div>
      </main>
    );
  }

  return (
    <main className="my-bookings-page">
      <div className="my-bookings-container">
        <Link to="/dashboard" className="my-bookings-back">
          ← Back to Dashboard
        </Link>

        <div className="my-bookings-header">
          <div>
            <span className="my-bookings-eyebrow">
              YOUR PARKING ACTIVITY
            </span>
            <h1>My Bookings</h1>
            <p>Manage your reservations and access your parking QR codes.</p>
          </div>

          <Link to="/dashboard" className="my-bookings-new-btn">
            + Book a Slot
          </Link>
        </div>

        {error && <div className="my-bookings-error">{error}</div>}

        {bookings.length === 0 ? (
          <div className="my-bookings-empty">
            <div className="my-bookings-empty-icon">P</div>
            <h2>No bookings yet</h2>
            <p>Your parking reservations will appear here.</p>
            <Link to="/dashboard" className="my-bookings-new-btn">
              Find a Parking Slot
            </Link>
          </div>
        ) : (
          <div className="my-bookings-list">
            {bookings.map((booking) => (
              <article className="my-booking-card" key={booking._id}>
                <div className="my-booking-top">
                  <div className="my-booking-slot">
                    <span>PARKING SLOT</span>
                    <h2>{booking.slotId}</h2>
                  </div>

                  <span className={`my-booking-status ${booking.status}`}>
                    {booking.status?.replace("_", " ") || "Unknown"}
                  </span>
                </div>

                <div className="my-booking-details">
                  <div>
                    <span>Booking ID</span>
                    <strong>{booking._id}</strong>
                  </div>

                  <div>
                    <span>Date</span>
                    <strong>{formatDate(booking.bookingDate)}</strong>
                  </div>

                  <div>
                    <span>Time</span>
                    <strong>
                      {booking.startTime} – {booking.endTime}
                    </strong>
                  </div>

                  <div>
                    <span>Vehicle</span>
                    <strong>
                      {booking.vehicleRegistration || "Not provided"}
                    </strong>
                  </div>

                  <div>
                    <span>Total Amount</span>
                    <strong>
                      {booking.totalPrice != null
                        ? `₹${booking.totalPrice}`
                        : "—"}
                    </strong>
                  </div>
                </div>

                <div className="my-booking-actions">
                  {["reserved", "confirmed", "checked_in"].includes(
                    booking.status
                  ) && (
                    <button
                      className="my-booking-qr-btn"
                      onClick={() => handleViewQR(booking._id)}
                      disabled={qrLoading}
                    >
                      {qrLoading ? "Generating QR..." : "View Booking QR →"}
                    </button>
                  )}

                  {booking.status === "completed" && (
                    <span className="my-booking-info">
                      This parking session is completed.
                    </span>
                  )}

                  {booking.status === "cancelled" && (
                    <span className="my-booking-info">
                      This booking was cancelled.
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {qrData && (
        <div className="my-booking-modal-overlay" onClick={closeQR}>
          <div
            className="my-booking-qr-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="my-booking-modal-close"
              onClick={closeQR}
              aria-label="Close QR code"
            >
              ×
            </button>

            <span className="my-bookings-eyebrow">SLOTIFY ACCESS PASS</span>
            <h2>Your Parking QR Code</h2>
            <p>Show this QR code to the parking administrator.</p>

            {qrData.qrCode ? (
              <img
                src={qrData.qrCode}
                alt="Parking booking QR code"
                className="my-booking-qr-image"
              />
            ) : (
              <div className="my-booking-qr-error">
                QR image was not included in the server response.
              </div>
            )}

            <div className="my-booking-qr-info">
              <p>
                <span>Booking ID</span>
                <strong>{qrData.bookingId}</strong>
              </p>

              <p>
                <span>QR Status</span>
                <strong>Ready for check-in / check-out</strong>
              </p>
            </div>

            <button
              className="my-booking-download-btn"
              onClick={handleDownloadQR}
              disabled={downloadLoading || !qrData.qrToken}
            >
              {downloadLoading ? "Preparing Download..." : "↓ Download QR Code"}
            </button>

            <button
              className="my-booking-qr-close-btn"
              onClick={closeQR}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

export default MyBookings;
