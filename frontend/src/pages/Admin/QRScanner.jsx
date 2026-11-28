
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Html5QrcodeScanner, Html5Qrcode } from "html5-qrcode";
import "./QRScanner.css";

const API_URL = "http://localhost:5000/api/bookings";

function CameraScanner({ onScan }) {
  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      "slotify-qr-reader",
      {
        fps: 10,
        qrbox: { width: 250, height: 250 },
        aspectRatio: 1,
        rememberLastUsedCamera: true,
      },
      false
    );

    scanner.render(
      (decodedText) => {
        onScan(decodedText);
        scanner.clear().catch(() => {});
      },
      () => {}
    );

    return () => {
      scanner.clear().catch(() => {});
    };
  }, [onScan]);

  return <div id="slotify-qr-reader" />;
}

function QRScanner() {
  const navigate = useNavigate();

  const [qrToken, setQrToken] = useState("");
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [cameraKey, setCameraKey] = useState(0);
  const [imageLoading, setImageLoading] = useState(false);

  const handleUnauthorized = () => {
    localStorage.removeItem("slotifyToken");
    localStorage.removeItem("slotifyUser");
    navigate("/login");
  };

  // Verify QR and fetch the latest booking status.
  const verifyQRCode = useCallback(async (decodedText) => {
    const token = localStorage.getItem("slotifyToken");

    if (!token) {
      navigate("/login");
      return;
    }

    setQrToken(decodedText);
    setBooking(null);
    setError("");
    setMessage("");
    setVerifying(true);

    try {
      const response = await fetch(`${API_URL}/verify-qr`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          qrToken: decodedText,
        }),
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        handleUnauthorized();
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Unable to verify QR code.");
      }

      setBooking(data.booking);
      setMessage(data.message || "QR code verified successfully.");
    } catch (err) {
      setError(err.message || "Unable to verify QR code.");
    } finally {
      setVerifying(false);
    }
  }, [navigate]);

  const handleScan = useCallback((decodedText) => {
    verifyQRCode(decodedText);
  }, [verifyQRCode]);

  // Upload and decode QR image.
  const handleImageUpload = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");
    setMessage("");
    setBooking(null);
    setQrToken("");

    const scanner = new Html5Qrcode("slotify-image-reader");

    try {
      setImageLoading(true);

      const decodedText = await scanner.scanFile(file, false);

      await verifyQRCode(decodedText);
    } catch (err) {
      console.error("QR image decoding error:", err);

      setError(
        `QR decoding failed: ${err.message || "Unknown error"}.`
      );
    } finally {
      setImageLoading(false);
      event.target.value = "";
      scanner.clear().catch(() => {});
    }
  };

  // Check in or check out vehicle.
  const handleVehicleAction = async (action) => {
    if (!qrToken) {
      setError("Please scan or upload a booking QR code first.");
      return;
    }

    const token = localStorage.getItem("slotifyToken");

    if (!token) {
      navigate("/login");
      return;
    }

    try {
      setLoading(true);
      setError("");
      setMessage("");

      const response = await fetch(`${API_URL}/${action}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ qrToken }),
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        handleUnauthorized();
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Vehicle operation failed.");
      }

      // Update the UI using the latest booking returned by backend.
      setBooking(data.booking);
      setMessage(data.message);
    } catch (err) {
      setError(err.message || "Unable to process the QR code.");
    } finally {
      setLoading(false);
    }
  };

  const resetScanner = () => {
    setQrToken("");
    setBooking(null);
    setError("");
    setMessage("");
    setCameraKey((previous) => previous + 1);
  };

  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const canCheckIn =
    booking &&
    ["reserved", "confirmed"].includes(booking.status);

  const canCheckOut =
    booking?.status === "checked_in";

  const isCompleted =
    booking?.status === "completed";

  return (
    <div className="qr-admin-page">
      <header className="qr-page-header">
        <div>
          <Link to="/admin" className="qr-back-link">
            ← Back to Admin Dashboard
          </Link>

          <span className="qr-eyebrow">PARKING OPERATIONS</span>
          <h1>QR Check-in / Check-out</h1>
          <p>
            Scan or upload a customer's booking QR code to manage vehicle
            entry and exit.
          </p>
        </div>

        <div className="qr-header-icon">▦</div>
      </header>

      <div className="qr-workspace">
        <section className="qr-panel">
          <div className="qr-panel-heading">
            <div>
              <span className="qr-step">STEP 01</span>
              <h2>Scan booking QR</h2>
              <p>Use your camera or upload the customer's QR image.</p>
            </div>

            <span className="qr-live-indicator">
              <span /> Scanner
            </span>
          </div>

          {!qrToken ? (
            <>
              <CameraScanner
                key={cameraKey}
                onScan={handleScan}
              />

              <div className="qr-upload-section">
                <div className="qr-upload-divider">
                  <span>OR</span>
                </div>

                <label
                  htmlFor="qr-image-upload"
                  className="qr-upload-btn"
                >
                  {imageLoading
                    ? "Reading QR image..."
                    : "↑ Upload QR Image"}
                </label>

                <input
                  id="qr-image-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  disabled={imageLoading || verifying}
                  hidden
                />

                <p>Choose a saved QR code image from your device.</p>

                <div id="slotify-image-reader" hidden />
              </div>
            </>
          ) : (
            <div className="qr-scanned-state">
              <div className="qr-scanned-icon">✓</div>
              <h3>QR code detected</h3>
              <p>
                {verifying
                  ? "Verifying booking details..."
                  : "The booking token has been captured."}
              </p>

              <button
                type="button"
                className="qr-secondary-btn"
                onClick={resetScanner}
                disabled={verifying || loading}
              >
                Scan another QR code
              </button>
            </div>
          )}

          <div className="qr-camera-note">
            <span>ⓘ</span>
            Allow camera access when using the camera scanner.
          </div>
        </section>

        <section className="qr-panel qr-action-panel">
          <div className="qr-panel-heading">
            <div>
              <span className="qr-step">STEP 02</span>
              <h2>Vehicle operations</h2>
              <p>Choose the appropriate action for this booking.</p>
            </div>
          </div>

          {!qrToken ? (
            <div className="qr-empty-state">
              <div className="qr-empty-icon">▦</div>
              <h3>Waiting for QR scan</h3>
              <p>
                Scan or upload a booking QR code to enable vehicle operations.
              </p>
            </div>
          ) : verifying ? (
            <div className="qr-empty-state">
              <h3>Verifying QR code...</h3>
              <p>Fetching the latest booking status.</p>
            </div>
          ) : !booking ? (
            <div className="qr-empty-state">
              <h3>Booking could not be verified</h3>
              <p>Please scan a valid booking QR code again.</p>
            </div>
          ) : (
            <div className="qr-action-content">
              <div className="qr-detected-banner">
                <span>✓</span>
                QR code successfully verified
              </div>

              <button
                type="button"
                className="qr-checkin-btn"
                onClick={() => handleVehicleAction("check-in")}
                disabled={loading || !canCheckIn}
              >
                {loading && canCheckIn
                  ? "Processing..."
                  : "↘ Check In Vehicle"}
              </button>

              <button
                type="button"
                className="qr-checkout-btn"
                onClick={() => handleVehicleAction("check-out")}
                disabled={loading || !canCheckOut}
              >
                {loading && canCheckOut
                  ? "Processing..."
                  : "↗ Check Out Vehicle"}
              </button>

              {isCompleted ? (
                <p className="qr-action-hint">
                  This parking session has already been completed.
                </p>
              ) : canCheckOut ? (
                <p className="qr-action-hint">
                  Vehicle is checked in. You can now check it out.
                </p>
              ) : (
                <p className="qr-action-hint">
                  Check-out becomes available after a successful check-in.
                </p>
              )}
            </div>
          )}

          {message && (
            <div className="qr-success-message">
              <span>✓</span>
              {message}
            </div>
          )}

          {error && (
            <div className="qr-error-message">
              <span>!</span>
              {error}
            </div>
          )}

          {booking && (
            <div className="qr-booking-details">
              <div className="qr-details-heading">
                <h3>Booking details</h3>
                <span className={`qr-status ${booking.status}`}>
                  {booking.status.replace("_", " ")}
                </span>
              </div>

              <div className="qr-detail-row">
                <span>Booking ID</span>
                <strong>{booking._id}</strong>
              </div>

              <div className="qr-detail-row">
                <span>Parking slot</span>
                <strong>{booking.slotId}</strong>
              </div>

              <div className="qr-detail-row">
                <span>Date</span>
                <strong>{formatDate(booking.bookingDate)}</strong>
              </div>

              <div className="qr-detail-row">
                <span>Time</span>
                <strong>
                  {booking.startTime} – {booking.endTime}
                </strong>
              </div>

              <div className="qr-detail-row">
                <span>Checked in</span>
                <strong>
                  {booking.checkedInAt
                    ? new Date(booking.checkedInAt).toLocaleString("en-IN")
                    : "Not yet"}
                </strong>
              </div>

              <div className="qr-detail-row">
                <span>Checked out</span>
                <strong>
                  {booking.checkedOutAt
                    ? new Date(booking.checkedOutAt).toLocaleString("en-IN")
                    : "Not yet"}
                </strong>
              </div>
            </div>
          )}

          {qrToken && (
            <button
              type="button"
              className="qr-reset-btn"
              onClick={resetScanner}
              disabled={loading || verifying}
            >
              Reset and scan next vehicle
            </button>
          )}
        </section>
      </div>

      <div className="qr-workflow-note">
        <strong>How it works</strong>
        <p>
          Scan or upload the booking QR, check in the vehicle when it arrives,
          and check it out when it leaves. Slotify updates the booking and
          parking slot statuses through the backend.
        </p>
      </div>
    </div>
  );
}

export default QRScanner;
