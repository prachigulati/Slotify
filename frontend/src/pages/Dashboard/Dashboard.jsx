import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import ParkingMap from "../../components/ParkingMap/ParkingMap";
import "./Dashboard.css";

const API_URL = "http://localhost:5000/api/slots";
const OPEN_MIN = 6 * 60; // 6:00 AM
const CLOSE_MIN = 23 * 60; // 11:00 PM

const DURATION_PRESETS = [
  { label: "30 min", minutes: 30 },
  { label: "1 hr", minutes: 60 },
  { label: "2 hrs", minutes: 120 },
  { label: "4 hrs", minutes: 240 },
  { label: "8 hrs", minutes: 480 },
];

/* ---------- HELPERS ---------- */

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

const toMinutes = (time) => {
  if (!time) return 0;

  const [h, m] = time.split(":").map(Number);

  return h * 60 + m;
};

const toTime = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(
    minutes % 60
  ).padStart(2, "0")}`;

const getDuration = (start, end) =>
  !start || !end ? 0 : toMinutes(end) - toMinutes(start);

const formatDate = (date) =>
  date
    ? new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
      })
    : "";

const formatTime = (time) => {
  if (!time) return "";

  const [hours, minutes] = time.split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";

  return `${hours % 12 || 12}:${String(minutes).padStart(
    2,
    "0"
  )} ${period}`;
};

const formatDuration = (minutes) => {
  if (minutes <= 0) return "—";

  const h = Math.floor(minutes / 60);
  const m = minutes % 60;

  if (h && m) return `${h}h ${m}m`;

  return h ? `${h}h` : `${m}m`;
};

const dayParts = (date) => {
  const d = new Date(`${date}T00:00:00Z`);

  return {
    weekday: d.toLocaleDateString("en-IN", {
      weekday: "short",
      timeZone: "UTC",
    }),
    day: d.toLocaleDateString("en-IN", {
      day: "numeric",
      timeZone: "UTC",
    }),
    month: d.toLocaleDateString("en-IN", {
      month: "short",
      timeZone: "UTC",
    }),
  };
};

const rupees = (value) =>
  `₹${Number(value ?? 0).toLocaleString("en-IN")}`;

/* ---------- SMALL ICONS ---------- */

const Icon = ({ children, size = 18 }) => (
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

const CalendarIcon = () => (
  <Icon>
    <rect x="3" y="4" width="18" height="18" rx="3" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </Icon>
);

const ClockIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Icon>
);

const CarIcon = () => (
  <Icon>
    <path d="M5 16l1.5-5.5A2 2 0 0 1 8.4 9h7.2a2 2 0 0 1 1.9 1.5L19 16" />
    <rect x="3" y="16" width="18" height="4" rx="1.5" />
    <path d="M7 20v1M17 20v1" />
  </Icon>
);

const GridIcon = () => (
  <Icon>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
  </Icon>
);

const AlertIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v4M12 16h.01" />
  </Icon>
);

const ArrowIcon = () => (
  <Icon size={16}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Icon>
);

/* ---------- COMPONENT ---------- */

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

  const [zoneFilter, setZoneFilter] = useState("all");
  const [sortBy, setSortBy] = useState("recommended");

  const duration = getDuration(startTime, endTime);

  const days = useMemo(
    () => Array.from({ length: 8 }, (_, i) => addDays(today, i)),
    [today]
  );

  /* ---------- VALIDATE BOOKING SELECTION ---------- */

  const selectionError = (() => {
    if (!selectedDate) {
      return "Select a booking date.";
    }

    if (
      selectedDate < today ||
      selectedDate > addDays(today, 7)
    ) {
      return "Choose a date within the next 7 days.";
    }

    if (!startTime || !endTime || duration <= 0) {
      return "Choose an end time that is after your start time.";
    }

    if (duration < 30) {
      return "Bookings must be at least 30 minutes.";
    }

    if (duration > 480) {
      return "Bookings can be at most 8 hours.";
    }

    if (startTime < "06:00" || endTime > "23:00") {
      return "Parking is open from 6:00 AM to 11:00 PM.";
    }

    if (
      selectedDate === today &&
      startTime <= getIndiaTime()
    ) {
      return "Choose a start time later than now.";
    }

    return "";
  })();

  /* ---------- KEEP SAME DURATION WHEN START TIME CHANGES ---------- */

  const handleStartChange = (value) => {
    setStartTime(value);

    if (!value) return;

    const keep = duration > 0 ? duration : 60;

    setEndTime(
      toTime(
        Math.min(toMinutes(value) + keep, CLOSE_MIN)
      )
    );
  };

  /* ---------- QUICK DURATION PRESETS ---------- */

  const handlePreset = (minutes) => {
    const start = startTime
      ? toMinutes(startTime)
      : OPEN_MIN;

    if (!startTime) {
      setStartTime(toTime(start));
    }

    setEndTime(
      toTime(Math.min(start + minutes, CLOSE_MIN))
    );
  };

  /* ---------- FETCH REAL-TIME AVAILABILITY ---------- */

  const fetchSlots = useCallback(
    async (signal) => {
      try {
        if (selectionError) {
          setSlots([]);
          setTotalSlots(0);
          setError("");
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

        if (
          response.status === 401 ||
          response.status === 403
        ) {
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

        setTotalSlots(
          data.totalSlots ?? data.slots?.length ?? 0
        );

      } catch (err) {
        if (err.name === "AbortError") return;

        setError(
          err.message || "Something went wrong."
        );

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

  /* ---------- AUTOMATICALLY REFRESH AVAILABILITY ---------- */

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

  /* ---------- AVAILABLE SLOTS ---------- */

  const availableSlots = useMemo(
    () =>
      slots.filter(
        (slot) =>
          slot.available &&
          slot.status !== "Maintenance" &&
          slot.status !== "Occupied"
      ),
    [slots]
  );

  /* ---------- ZONES ---------- */

  const zones = useMemo(
    () =>
      [
        ...new Set(
          availableSlots
            .map((slot) => slot.zone)
            .filter(Boolean)
        ),
      ].sort(),
    [availableSlots]
  );

  const activeZone = zones.includes(zoneFilter)
    ? zoneFilter
    : "all";

  /* ---------- FILTER AND SORT ---------- */

  const visibleSlots = useMemo(() => {
    const filtered =
      activeZone === "all"
        ? availableSlots
        : availableSlots.filter(
            (slot) => slot.zone === activeZone
          );

    if (sortBy === "price") {
      return [...filtered].sort(
        (a, b) =>
          Number(a.price ?? 0) -
          Number(b.price ?? 0)
      );
    }

    return filtered;
  }, [availableSlots, activeZone, sortBy]);

  /* ---------- BOOKING NAVIGATION ---------- */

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

  /* ---------- RETRY ---------- */

  const handleRetry = () => {
    fetchSlots(new AbortController().signal);
  };

  const showSkeleton = loading && !selectionError;

  /* ---------- UI ---------- */

  return (
    <main className="dash">
      <div className="dash-container">

        {/* HEADER */}

        <header className="dash-header">
          <div>
            <h1>Find a parking space</h1>

            <p>
              Pick a day and time, then reserve your space.
              You will get a QR code to check in.
            </p>
          </div>

          <div className="live-pill">
            <span className="live-dot" />
            Live availability
          </div>
        </header>

        {/* PLANNER */}

        <section
          className="planner"
          aria-label="Choose your parking time"
        >
          <div className="planner-block">
            <div className="block-title">
              <CalendarIcon />
              <h2>Date</h2>
            </div>

            <div
              className="date-strip"
              role="radiogroup"
              aria-label="Date"
            >
              {days.map((day, index) => {
                const parts = dayParts(day);
                const active = day === selectedDate;

                return (
                  <button
                    key={day}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`date-chip ${
                      active ? "is-active" : ""
                    }`}
                    onClick={() => setSelectedDate(day)}
                  >
                    <span className="date-chip-top">
                      {index === 0
                        ? "Today"
                        : parts.weekday}
                    </span>

                    <strong>{parts.day}</strong>

                    <span className="date-chip-bottom">
                      {parts.month}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="planner-block">
            <div className="block-title">
              <ClockIcon />
              <h2>Time</h2>
            </div>

            <div className="time-row">
              <div className="field">
                <label htmlFor="start-time">From</label>

                <input
                  id="start-time"
                  type="time"
                  min="06:00"
                  max="22:30"
                  value={startTime}
                  onChange={(event) =>
                    handleStartChange(event.target.value)
                  }
                />
              </div>

              <span
                className="time-divider"
                aria-hidden="true"
              >
                <ArrowIcon />
              </span>

              <div className="field">
                <label htmlFor="end-time">To</label>

                <input
                  id="end-time"
                  type="time"
                  min="06:30"
                  max="23:00"
                  value={endTime}
                  onChange={(event) =>
                    setEndTime(event.target.value)
                  }
                />
              </div>
            </div>

            <div
              className="preset-row"
              role="group"
              aria-label="Quick duration"
            >
              <span className="preset-label">Stay for</span>

              {DURATION_PRESETS.map((preset) => (
                <button
                  key={preset.minutes}
                  type="button"
                  className={`preset ${
                    duration === preset.minutes
                      ? "is-active"
                      : ""
                  }`}
                  onClick={() =>
                    handlePreset(preset.minutes)
                  }
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {selectionError && (
            <div className="inline-alert" role="alert">
              <AlertIcon />
              <span>{selectionError}</span>
            </div>
          )}

          <div className="planner-summary">
            <div className="summary-text">
              <span>Your booking</span>

              <strong>
                {formatDate(selectedDate)},{" "}
                {formatTime(startTime)} –{" "}
                {formatTime(endTime)}
              </strong>
            </div>

            <dl className="stats">
              <div className="stat stat-available">
                <dt>Available</dt>
                <dd>
                  {showSkeleton
                    ? "—"
                    : availableSlots.length}
                </dd>
              </div>

              <div className="stat">
                <dt>Total spaces</dt>
                <dd>
                  {showSkeleton ? "—" : totalSlots}
                </dd>
              </div>

              <div className="stat">
                <dt>Duration</dt>
                <dd>{formatDuration(duration)}</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* MAP */}

        <section className="section">
          <div className="section-head">
            <div>
              <h2>Parking map</h2>

              <p>
                Choose an entrance to see the closest free spaces.
              </p>
            </div>
          </div>

          <ParkingMap
            slots={slots}
            loading={loading}
            error={selectionError || error}
            date={selectedDate}
            startTime={startTime}
            endTime={endTime}
            onBookSlot={handleBooking}
          />
        </section>

        {/* AVAILABLE SPACES LIST */}

        <section className="section">
          <div className="section-head">
            <div>
              <h2>Available spaces</h2>

              <p>
                {showSkeleton
                  ? "Checking availability…"
                  : selectionError || error
                  ? "Fix the issue above to see spaces."
                  : `${visibleSlots.length} ${
                      visibleSlots.length === 1
                        ? "space"
                        : "spaces"
                    } for ${formatDuration(duration)}${
                      activeZone !== "all"
                        ? ` in ${activeZone}`
                        : ""
                    }`}
              </p>
            </div>

            {!showSkeleton &&
              !error &&
              !selectionError &&
              availableSlots.length > 0 && (
                <div className="list-controls">
                  {zones.length > 1 && (
                    <div
                      className="zone-filter"
                      role="group"
                      aria-label="Filter by zone"
                    >
                      <button
                        type="button"
                        className={`filter-chip ${
                          activeZone === "all"
                            ? "is-active"
                            : ""
                        }`}
                        onClick={() =>
                          setZoneFilter("all")
                        }
                      >
                        All zones
                      </button>

                      {zones.map((zone) => (
                        <button
                          key={zone}
                          type="button"
                          className={`filter-chip ${
                            activeZone === zone
                              ? "is-active"
                              : ""
                          }`}
                          onClick={() =>
                            setZoneFilter(zone)
                          }
                        >
                          {zone}
                        </button>
                      ))}
                    </div>
                  )}

                  <label className="sort-select">
                    <span>Sort</span>

                    <select
                      value={sortBy}
                      onChange={(event) =>
                        setSortBy(event.target.value)
                      }
                    >
                      <option value="recommended">
                        Recommended
                      </option>

                      <option value="price">
                        Lowest price
                      </option>
                    </select>
                  </label>
                </div>
              )}
          </div>

          {/* LOADING SKELETON */}

          {showSkeleton ? (
            <div
              className="space-grid"
              aria-busy="true"
            >
              {Array.from({ length: 6 }).map((_, index) => (
                <div
                  className="space-card skeleton"
                  key={index}
                >
                  <span className="sk sk-line sk-w40" />
                  <span className="sk sk-line sk-w70" />
                  <span className="sk sk-line sk-w100" />
                  <span className="sk sk-btn" />
                </div>
              ))}
            </div>

          ) : selectionError ? (
            <div className="state-box">
              <div className="state-icon state-warn">
                <ClockIcon />
              </div>

              <h3>Adjust your schedule</h3>
              <p>{selectionError}</p>
            </div>

          ) : error ? (
            <div className="state-box">
              <div className="state-icon state-bad">
                <AlertIcon />
              </div>

              <h3>Couldn’t load parking spaces</h3>
              <p>{error}</p>

              <button
                type="button"
                className="btn-primary"
                onClick={handleRetry}
              >
                Try again
              </button>
            </div>

          ) : visibleSlots.length === 0 ? (
            <div className="state-box">
              <div className="state-icon">
                <CarIcon />
              </div>

              <h3>No spaces free for this time</h3>

              <p>
                Try a different date, shorten your stay,
                or move your start time to find an open space.
              </p>

              {activeZone !== "all" && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setZoneFilter("all")}
                >
                  Show all zones
                </button>
              )}
            </div>

          ) : (
            <div className="space-grid">
              {visibleSlots.map((slot) => {
                const total = Math.round(
                  (Number(slot.price ?? 0) * duration) / 60
                );

                return (
                  <article
                    className="space-card"
                    key={slot.slotNumber}
                  >
                    <div className="space-top">
                      <div className="space-id">
                        <span className="space-icon">
                          <GridIcon />
                        </span>

                        <div>
                          <small>Space</small>
                          <h3>{slot.slotNumber}</h3>
                        </div>
                      </div>

                      <span className="badge-free">
                        <span className="status-dot" />
                        Free
                      </span>
                    </div>

                    <ul className="space-meta">
                      <li>
                        <span>Zone</span>
                        <strong>{slot.zone || "—"}</strong>
                      </li>

                      <li>
                        <span>Vehicle</span>
                        <strong>
                          {slot.type || "Standard"}
                        </strong>
                      </li>

                      <li>
                        <span>Rate</span>
                        <strong>
                          {rupees(slot.price)}/hr
                        </strong>
                      </li>
                    </ul>

                    <div className="space-bottom">
                      <div className="space-total">
                        <small>Estimated total</small>
                        <strong>{rupees(total)}</strong>
                      </div>

                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => handleBooking(slot)}
                        aria-label={`Reserve space ${slot.slotNumber}`}
                      >
                        Reserve
                        <ArrowIcon />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* FOOTER */}

        <footer className="dash-footer">
          <strong>Slotify</strong>

          <span>
            Availability is checked for your selected date and time.
          </span>
        </footer>

      </div>
    </main>
  );
}

export default Dashboard;