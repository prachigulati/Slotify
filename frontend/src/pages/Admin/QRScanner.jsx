import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Html5QrcodeScanner, Html5Qrcode } from "html5-qrcode";
import "./QRScanner.css";

const API_URL = "http://localhost:5000/api/bookings";

/* ---------- QR decoding helpers (unchanged logic) ---------- */

// Decode an image using html5-qrcode.
async function decodeImage(file) {
  const scanner = new Html5Qrcode("slotify-image-reader", {
    verbose: false,
  });

  try {
    return await scanner.scanFile(file, false);
  } finally {
    try {
      await scanner.clear();
    } catch {
      // The scanner may already have stopped.
    }
  }
}

// Enlarge and enhance an image to help decode small or unclear QR codes.
async function enhanceImage(file) {
  if (typeof createImageBitmap === "undefined") {
    return null;
  }

  let bitmap;

  try {
    bitmap = await createImageBitmap(file);

    const scale = Math.max(
      1,
      Math.min(2, 2400 / Math.max(bitmap.width, bitmap.height))
    );

    const canvas = document.createElement("canvas");

    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);

    const context = canvas.getContext("2d");

    if (!context) return null;

    context.filter = "grayscale(1) contrast(1.4)";
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise((resolve) => {
      canvas.toBlob(resolve, "image/png");
    });

    if (!blob) return null;

    return new File([blob], "slotify-enhanced-qr.png", { type: "image/png" });
  } catch (error) {
    console.error("Image enhancement failed:", error);
    return null;
  } finally {
    bitmap?.close();
  }
}

/* ---------- display helpers ---------- */

const formatDate = (date) => {
  if (!date) return "—";

  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const formatTime = (time) => {
  if (!time) return "";
  const [hours, minutes] = time.split(":").map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${
    hours >= 12 ? "PM" : "AM"
  }`;
};

const formatDateTime = (value) =>
  value
    ? new Date(value).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      })
    : "Not yet";

const statusLabel = (status = "") => status.replace(/_/g, " ");

/* ---------- icons ---------- */

const Icon = ({ children, size = 20 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

const QrIcon = ({ size }) => (
  <Icon size={size}>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <path d="M14 14h3v3h-3zM20 14v.01M14 20h3M20 17v4" />
  </Icon>
);
const CameraIcon = () => (
  <Icon size={18}>
    <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
    <circle cx="12" cy="13" r="3.5" />
  </Icon>
);
const UploadIcon = ({ size }) => (
  <Icon size={size}>
    <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />
  </Icon>
);
const CheckIcon = ({ size }) => (
  <Icon size={size}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icon>
);
const AlertIcon = () => (
  <Icon size={18}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v4M12 16h.01" />
  </Icon>
);
const LoginIcon = () => (
  <Icon size={18}>
    <path d="M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5M4 12h11M11 8l4 4-4 4" />
  </Icon>
);
const LogoutIcon = () => (
  <Icon size={18}>
    <path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5M9 12h11M16 8l4 4-4 4" />
  </Icon>
);
const ArrowLeftIcon = () => (
  <Icon size={16}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </Icon>
);

/* ---------- camera ---------- */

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

/* ---------- page ---------- */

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
  const [mode, setMode] = useState("camera");
  const [dragging, setDragging] = useState(false);

  const handleUnauthorized = () => {
    localStorage.removeItem("slotifyToken");
    localStorage.removeItem("slotifyUser");
    navigate("/login");
  };

  // Verify QR token with backend.
  const verifyQRCode = useCallback(
    async (decodedText) => {
      const token = localStorage.getItem("slotifyToken");

      if (!token) {
        navigate("/login");
        return;
      }

      if (!decodedText || !decodedText.trim()) {
        setError("The QR code does not contain a valid booking token.");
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
          body: JSON.stringify({ qrToken: decodedText.trim() }),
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
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [navigate]
  );

  const handleScan = useCallback(
    (decodedText) => {
      verifyQRCode(decodedText);
    },
    [verifyQRCode]
  );

  // Decode an uploaded/dropped image, with an enhanced-image fallback.
  const processImageFile = async (file) => {
    if (!file) return;

    setError("");
    setMessage("");
    setBooking(null);
    setQrToken("");

    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file (PNG, JPG or WEBP).");
      return;
    }

    try {
      setImageLoading(true);

      let decodedText;

      try {
        decodedText = await decodeImage(file);
      } catch (firstError) {
        console.warn(
          "Original QR image could not be decoded. Trying enhanced image...",
          firstError
        );

        const enhancedFile = await enhanceImage(file);

        if (!enhancedFile) {
          throw firstError;
        }

        decodedText = await decodeImage(enhancedFile);
      }

      if (!decodedText) {
        throw new Error("No readable QR code was found in the image.");
      }

      await verifyQRCode(decodedText);
    } catch (err) {
      console.error("QR image decoding error:", err);

      setError(
        "We couldn’t read a QR code in this image. Use a clear image that shows the whole QR code."
      );
    } finally {
      setImageLoading(false);
    }
  };

  const handleImageUpload = (event) => {
    const file = event.target.files?.[0];
    const input = event.currentTarget;

    processImageFile(file).finally(() => {
      input.value = "";
    });
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);

    if (imageLoading || verifying) return;
    processImageFile(event.dataTransfer.files?.[0]);
  };

  // Check in or check out vehicle.
  const handleVehicleAction = async (action) => {
    if (!qrToken) {
      setError("Scan or upload a booking QR code first.");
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

      setBooking(data.booking);
      setMessage(data.message || "Vehicle operation completed.");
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

  const canCheckIn = booking && ["reserved", "confirmed"].includes(booking.status);
  const canCheckOut = booking?.status === "checked_in";
  const isCompleted = booking?.status === "completed";
  const verifyFailed = Boolean(qrToken) && !verifying && !booking;

  // progress: 1 = scan, 2 = verify, 3 = vehicle action
  const step = booking ? 3 : qrToken ? 2 : 1;
  const steps = ["Scan QR", "Verify booking", "Vehicle action"];

  const busy = loading || verifying || imageLoading;

  return (
    <div className="qr-page">
      <div className="qr-container">
        <header className="qr-header">
          <Link to="/admin" className="qr-back">
            <ArrowLeftIcon />
            Admin dashboard
          </Link>

          <div className="qr-title-row">
            <div className="qr-title-icon">
              <QrIcon size={26} />
            </div>
            <div>
              <h1>Check-in and check-out</h1>
              <p>
                Scan a customer’s booking QR code to record a vehicle arriving
                or leaving.
              </p>
            </div>
          </div>

          <ol className="qr-steps" aria-label="Progress">
            {steps.map((label, index) => {
              const number = index + 1;
              const state =
                number < step ? "done" : number === step ? "current" : "todo";

              return (
                <li
                  key={label}
                  className={`qr-step qr-step-${state}`}
                  aria-current={state === "current" ? "step" : undefined}
                >
                  <span className="qr-step-dot">
                    {state === "done" ? <CheckIcon size={14} /> : number}
                  </span>
                  {label}
                </li>
              );
            })}
          </ol>
        </header>

        <div className="qr-workspace">
          {/* ---------- SCANNER ---------- */}
          <section className="qr-panel" aria-label="Scan booking QR">
            {!qrToken ? (
              <>
                <div className="qr-tabs" role="tablist" aria-label="Scan method">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "camera"}
                    className={`qr-tab ${mode === "camera" ? "is-active" : ""}`}
                    onClick={() => setMode("camera")}
                  >
                    <CameraIcon />
                    Use camera
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "upload"}
                    className={`qr-tab ${mode === "upload" ? "is-active" : ""}`}
                    onClick={() => setMode("upload")}
                  >
                    <UploadIcon size={18} />
                    Upload image
                  </button>
                </div>

                {mode === "camera" ? (
                  <>
                    <CameraScanner key={cameraKey} onScan={handleScan} />
                    <p className="qr-hint">
                      Allow camera access, then hold the QR code inside the
                      square.
                    </p>
                  </>
                ) : (
                  <>
                    <label
                      htmlFor="qr-image-upload"
                      className={`qr-drop ${dragging ? "is-drag" : ""} ${
                        busy ? "is-busy" : ""
                      }`}
                      onDragOver={(event) => {
                        event.preventDefault();
                        setDragging(true);
                      }}
                      onDragLeave={() => setDragging(false)}
                      onDrop={handleDrop}
                    >
                      <span className="qr-drop-icon">
                        <UploadIcon size={26} />
                      </span>
                      <strong>
                        {imageLoading ? "Reading image…" : "Upload a QR image"}
                      </strong>
                      <span>
                        Drag and drop here, or click to browse. PNG, JPG or
                        WEBP.
                      </span>
                    </label>

                    <input
                      id="qr-image-upload"
                      className="qr-sr-only"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImageUpload}
                      disabled={busy}
                    />
                  </>
                )}

                {error && (
                  <div className="qr-alert qr-alert-error" role="alert">
                    <AlertIcon />
                    <span>{error}</span>
                  </div>
                )}
              </>
            ) : (
              <div className="qr-scanned">
                {verifying ? (
                  <>
                    <div className="qr-spinner" />
                    <h3>Verifying booking…</h3>
                    <p>Checking the latest booking status.</p>
                  </>
                ) : booking ? (
                  <>
                    <div className="qr-scanned-icon qr-ok">
                      <CheckIcon size={28} />
                    </div>
                    <h3>QR code verified</h3>
                    <p>The booking details are shown next to this panel.</p>
                  </>
                ) : (
                  <>
                    <div className="qr-scanned-icon qr-bad">
                      <AlertIcon />
                    </div>
                    <h3>Couldn’t verify this QR code</h3>
                    <p>Check the message and try scanning again.</p>
                  </>
                )}

                <button
                  type="button"
                  className="qr-btn qr-btn-secondary"
                  onClick={resetScanner}
                  disabled={busy}
                >
                  Scan another QR code
                </button>
              </div>
            )}

            {/* Off-screen node used by html5-qrcode to decode uploaded files */}
            <div
              id="slotify-image-reader"
              aria-hidden="true"
              style={{
                position: "fixed",
                left: "-10000px",
                top: 0,
                width: "1px",
                height: "1px",
                overflow: "hidden",
              }}
            />
          </section>

          {/* ---------- RESULT / ACTIONS ---------- */}
          <section
            className="qr-panel"
            aria-label="Booking and vehicle actions"
            aria-live="polite"
          >
            {qrToken && error && (
              <div className="qr-alert qr-alert-error" role="alert">
                <AlertIcon />
                <span>{error}</span>
              </div>
            )}

            {!qrToken ? (
              <div className="qr-empty">
                <div className="qr-empty-icon">
                  <QrIcon size={28} />
                </div>
                <h3>Waiting for a QR code</h3>
                <p>
                  Booking details and the check-in or check-out button will
                  appear here after you scan.
                </p>
              </div>
            ) : verifying ? (
              <div className="qr-skeleton" aria-busy="true">
                <span className="qr-sk qr-sk-title" />
                <span className="qr-sk qr-sk-line" />
                <span className="qr-sk qr-sk-line" />
                <span className="qr-sk qr-sk-line" />
                <span className="qr-sk qr-sk-btn" />
              </div>
            ) : booking ? (
              <div className="qr-booking">
                {message && (
                  <div className="qr-alert qr-alert-success">
                    <CheckIcon size={18} />
                    <span>{message}</span>
                  </div>
                )}

                <div className="qr-booking-head">
                  <div>
                    <small>Parking space</small>
                    <h2>{booking.slotId}</h2>
                  </div>
                  <span className={`qr-status qr-status-${booking.status}`}>
                    {statusLabel(booking.status)}
                  </span>
                </div>

                <dl className="qr-details">
                  <div>
                    <dt>Date</dt>
                    <dd>{formatDate(booking.bookingDate)}</dd>
                  </div>
                  <div>
                    <dt>Booked time</dt>
                    <dd>
                      {formatTime(booking.startTime)} –{" "}
                      {formatTime(booking.endTime)}
                    </dd>
                  </div>
                  <div>
                    <dt>Checked in</dt>
                    <dd>{formatDateTime(booking.checkedInAt)}</dd>
                  </div>
                  <div>
                    <dt>Checked out</dt>
                    <dd>{formatDateTime(booking.checkedOutAt)}</dd>
                  </div>
                  <div>
                    <dt>Booking ID</dt>
                    <dd className="qr-id" title={booking._id}>
                      {booking._id}
                    </dd>
                  </div>
                </dl>

                <div className="qr-actions">
                  {canCheckIn && (
                    <button
                      type="button"
                      className="qr-btn qr-btn-primary"
                      onClick={() => handleVehicleAction("check-in")}
                      disabled={loading}
                    >
                      <LoginIcon />
                      {loading ? "Checking in…" : "Check in vehicle"}
                    </button>
                  )}

                  {canCheckOut && (
                    <button
                      type="button"
                      className="qr-btn qr-btn-success"
                      onClick={() => handleVehicleAction("check-out")}
                      disabled={loading}
                    >
                      <LogoutIcon />
                      {loading ? "Checking out…" : "Check out vehicle"}
                    </button>
                  )}

                  {isCompleted && (
                    <p className="qr-note">
                      This parking session is complete. Nothing more to do.
                    </p>
                  )}

                  {!canCheckIn && !canCheckOut && !isCompleted && (
                    <p className="qr-note">
                      This booking is {statusLabel(booking.status)}, so it
                      can’t be checked in or out.
                    </p>
                  )}

                  {canCheckOut && (
                    <p className="qr-note">
                      The vehicle is checked in. Check it out when it leaves.
                    </p>
                  )}

                  <button
                    type="button"
                    className="qr-btn qr-btn-secondary"
                    onClick={resetScanner}
                    disabled={loading}
                  >
                    Scan next vehicle
                  </button>
                </div>
              </div>
            ) : (
              <div className="qr-empty">
                <div className="qr-empty-icon qr-bad">
                  <AlertIcon />
                </div>
                <h3>No booking found</h3>
                <p>
                  This QR code couldn’t be matched to a booking. Scan a valid
                  Slotify booking QR code.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default QRScanner;
