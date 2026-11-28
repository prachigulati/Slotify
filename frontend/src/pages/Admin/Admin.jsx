
import { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import "./Admin.css";

const API_URL = "http://localhost:5000/api/slots";
const BOOKING_API_URL = "http://localhost:5000/api/bookings";

function Admin() {
  // -------------------- SLOT STATE --------------------

  const [slots, setSlots] = useState([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [editingSlot, setEditingSlot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [formData, setFormData] = useState({
    number: "",
    type: "Car",
    zone: "",
    price: "",
    status: "Available",
  });

  // -------------------- BOOKING STATE --------------------

  const [bookings, setBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [bookingsError, setBookingsError] = useState("");
  const [bookingSearch, setBookingSearch] = useState("");
  const [bookingFilter, setBookingFilter] = useState("All");

  // -------------------- PARKING LAYOUT UPLOAD --------------------

  const fileInputRef = useRef(null);

  const [layoutFile, setLayoutFile] = useState(null);
  const [layoutData, setLayoutData] = useState(null);
  const [layoutUploading, setLayoutUploading] = useState(false);
  const [layoutError, setLayoutError] = useState("");
  const [layoutMessage, setLayoutMessage] = useState("");

  // -------------------- AUTHENTICATION --------------------

  const getToken = () => localStorage.getItem("slotifyToken");

  const handleUnauthorized = () => {
    localStorage.removeItem("slotifyToken");
    localStorage.removeItem("slotifyUser");
    window.location.href = "/login";
  };

  // -------------------- SLOT HELPERS --------------------

  const formatSlot = (slot) => ({
    id: slot._id,
    number: slot.slotNumber,
    type: slot.type,
    zone: slot.zone,
    price: slot.price,
    status: slot.status,
  });

  // -------------------- FETCH SLOTS --------------------

  const fetchSlots = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(API_URL, {
        headers: {
          Authorization: `Bearer ${getToken()}`,
        },
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        handleUnauthorized();
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Could not load parking slots.");
      }

      setSlots((data.slots || []).map(formatSlot));
    } catch (err) {
      setError(err.message || "Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  }, []);

  // -------------------- FETCH BOOKINGS --------------------

  const fetchBookings = useCallback(async () => {
    try {
      setBookingsLoading(true);
      setBookingsError("");

      const response = await fetch(`${BOOKING_API_URL}/admin/all`, {
        headers: {
          Authorization: `Bearer ${getToken()}`,
        },
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        handleUnauthorized();
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Could not load bookings.");
      }

      setBookings(data.bookings || []);
    } catch (err) {
      setBookingsError(err.message || "Unable to load bookings.");
    } finally {
      setBookingsLoading(false);
    }
  }, []);

  // -------------------- INITIAL LOAD --------------------

  useEffect(() => {
    fetchSlots();
    fetchBookings();
  }, [fetchSlots, fetchBookings]);

  // -------------------- SLOT STATISTICS --------------------

  const available = slots.filter(
    (s) => s.status === "Available"
  ).length;

  const occupied = slots.filter(
    (s) => s.status === "Occupied"
  ).length;

  const maintenance = slots.filter(
    (s) => s.status === "Maintenance"
  ).length;

  const filteredSlots = slots.filter((slot) => {
    const matchesSearch =
      slot.number.toLowerCase().includes(search.toLowerCase()) ||
      slot.zone.toLowerCase().includes(search.toLowerCase());

    const matchesFilter =
      filter === "All" || slot.status === filter;

    return matchesSearch && matchesFilter;
  });

  // -------------------- BOOKING STATISTICS --------------------

  const totalBookings = bookings.length;

  const confirmedBookings = bookings.filter(
    (booking) => booking.status === "confirmed"
  ).length;

  const checkedInBookings = bookings.filter(
    (booking) => booking.status === "checked_in"
  ).length;

  const completedBookings = bookings.filter(
    (booking) => booking.status === "completed"
  ).length;

  // -------------------- FILTER BOOKINGS --------------------

  const filteredBookings = bookings.filter((booking) => {
    const customerName = booking.userId?.name || "";
    const customerEmail = booking.userId?.email || "";

    const matchesSearch = [
      customerName,
      customerEmail,
      booking.slotId || "",
      booking.bookingDate || "",
    ].some((value) =>
      value.toLowerCase().includes(bookingSearch.toLowerCase())
    );

    const matchesFilter =
      bookingFilter === "All" ||
      booking.status === bookingFilter;

    return matchesSearch && matchesFilter;
  });

  // -------------------- SLOT FORM --------------------

  const openAddForm = () => {
    setEditingSlot(null);

    setFormData({
      number: "",
      type: "Car",
      zone: "",
      price: "",
      status: "Available",
    });

    setShowForm(true);
  };

  const openEditForm = (slot) => {
    setEditingSlot(slot);

    setFormData({
      number: slot.number,
      type: slot.type,
      zone: slot.zone,
      price: slot.price,
      status: slot.status,
    });

    setShowForm(true);
  };

  // -------------------- ADD / UPDATE SLOT --------------------

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.number.trim() || !formData.zone.trim()) {
      alert("Please fill in all required fields.");
      return;
    }

    if (
      formData.price === "" ||
      !Number.isFinite(Number(formData.price)) ||
      Number(formData.price) < 0
    ) {
      alert("Please enter a valid price.");
      return;
    }

    setSaving(true);

    try {
      const isEditing = Boolean(editingSlot);

      const url = isEditing
        ? `${API_URL}/${encodeURIComponent(editingSlot.number)}`
        : API_URL;

      const response = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          slotNumber: formData.number.trim(),
          type: formData.type,
          zone: formData.zone.trim(),
          price: Number(formData.price),
          status: formData.status,
        }),
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        handleUnauthorized();
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Could not save parking slot.");
      }

      alert(data.message);

      setShowForm(false);
      setEditingSlot(null);

      await fetchSlots();
    } catch (err) {
      alert(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  // -------------------- DELETE SLOT --------------------

  const handleDelete = async (id) => {
    const slot = slots.find((item) => item.id === id);

    if (!slot) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete parking slot ${slot.number}?`
    );

    if (!confirmed) return;

    try {
      const response = await fetch(
        `${API_URL}/${encodeURIComponent(slot.number)}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${getToken()}`,
          },
        }
      );

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        handleUnauthorized();
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Could not delete parking slot.");
      }

      alert(data.message);

      await fetchSlots();
    } catch (err) {
      alert(err.message || "Something went wrong.");
    }
  };

  // -------------------- SELECT PARKING LAYOUT JSON --------------------

  const handleLayoutFileChange = async (e) => {
    const file = e.target.files?.[0];

    setLayoutError("");
    setLayoutMessage("");
    setLayoutData(null);
    setLayoutFile(null);

    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".json")) {
      setLayoutError("Please select a valid .json file.");
      e.target.value = "";
      return;
    }

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);

      // Basic frontend validation.
      // The backend performs complete validation.

      if (
        !parsed ||
        typeof parsed !== "object" ||
        Array.isArray(parsed) ||
        parsed.version !== 1 ||
        !parsed.parkingArea ||
        !Array.isArray(parsed.gates) ||
        !Array.isArray(parsed.slots) ||
        !parsed.roads ||
        !Array.isArray(parsed.roads.nodes) ||
        !Array.isArray(parsed.roads.edges)
      ) {
        throw new Error(
          "The JSON file does not follow the required parking layout structure."
        );
      }

      setLayoutFile(file);
      setLayoutData(parsed);
    } catch (error) {
      setLayoutError(
        error instanceof SyntaxError
          ? "Invalid JSON file. Please check its syntax."
          : error.message
      );

      e.target.value = "";
    }
  };

  // -------------------- IMPORT PARKING LAYOUT --------------------

  const handleLayoutUpload = async () => {
    if (!layoutData || !layoutFile) {
      setLayoutError(
        "Please select a valid parking layout JSON file first."
      );
      return;
    }

    const confirmed = window.confirm(
      `Import "${layoutFile.name}"?\n\n` +
      `Parking area: ${layoutData.parkingArea.name}\n` +
      `Slots: ${layoutData.slots.length}\n` +
      `Gates: ${layoutData.gates.length}\n\n` +
      "This will create your parking layout."
    );

    if (!confirmed) return;

    setLayoutUploading(true);
    setLayoutError("");
    setLayoutMessage("");

    try {
      const response = await fetch(`${API_URL}/import-layout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify(layoutData),
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        handleUnauthorized();
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message || "Could not import parking layout."
        );
      }

      setLayoutMessage(
        `${data.message} ${data.importedSlots} slots, ${data.gates} gates, ` +
        `${data.roadNodes} road nodes and ${data.roadConnections} road connections imported.`
      );

      setLayoutFile(null);
      setLayoutData(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      // Refresh the admin slot table after import.
      await fetchSlots();

    } catch (error) {
      setLayoutError(
        error.message || "Unable to import parking layout."
      );
    } finally {
      setLayoutUploading(false);
    }
  };

  // -------------------- CLEAR SELECTED LAYOUT --------------------

  const clearLayoutFile = () => {
    setLayoutFile(null);
    setLayoutData(null);
    setLayoutError("");
    setLayoutMessage("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // -------------------- FORMAT DATE --------------------

  const formatDate = (date) => {
    if (!date) return "—";

    const parsedDate = new Date(`${date}T00:00:00`);

    if (Number.isNaN(parsedDate.getTime())) return date;

    return parsedDate.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  // -------------------- UI --------------------

  return (
    <div className="admin-layout">

      {/* SIDEBAR */}

      <aside className="admin-sidebar">
        <Link to="/" className="admin-brand">
          <span>P</span> Slotify
        </Link>

        <p className="sidebar-label">MANAGEMENT</p>

        <a href="#overview" className="sidebar-link active">
          ▦ Overview
        </a>

        <a href="#slots" className="sidebar-link">
          ▣ Parking Slots
        </a>

        <a href="#parking-layout" className="sidebar-link">
          ◈ Parking Layout
        </a>

        <a href="#bookings" className="sidebar-link">
          ▤ Bookings
        </a>

        <Link to="/admin/qr-scanner" className="sidebar-link">
          ▦ QR Check-in / Check-out
        </Link>

        <div className="sidebar-bottom">
          <Link to="/" className="sidebar-link">
            ↗ Visit Website
          </Link>

          <button
            className="sidebar-link"
            onClick={() => {
              localStorage.removeItem("slotifyToken");
              localStorage.removeItem("slotifyUser");
              window.location.href = "/login";
            }}
          >
            Log Out
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}

      <main className="admin-main">

        <header className="admin-header">
          <div>
            <span className="admin-greeting">ADMINISTRATION</span>
            <h1>Dashboard Overview</h1>
          </div>

          <div className="admin-profile">
            <div className="admin-avatar">A</div>
            <div>
              <strong>Administrator</strong>
              <span>Admin Account</span>
            </div>
          </div>
        </header>

        {/* OVERVIEW */}

        <section id="overview" className="admin-section">
          <div className="admin-stats">

            <div className="admin-stat-card">
              <span>Total Slots</span>
              <h2>{slots.length}</h2>
              <small>Registered parking spaces</small>
            </div>

            <div className="admin-stat-card">
              <span>Available</span>
              <h2 className="stat-green">{available}</h2>
              <small>Ready for booking</small>
            </div>

            <div className="admin-stat-card">
              <span>Occupied</span>
              <h2 className="stat-red">{occupied}</h2>
              <small>Currently occupied</small>
            </div>

            <div className="admin-stat-card">
              <span>Maintenance</span>
              <h2 className="stat-orange">{maintenance}</h2>
              <small>Unavailable slots</small>
            </div>

          </div>
        </section>

        {/* PARKING LAYOUT UPLOAD */}

        <section id="parking-layout" className="admin-section">

          <div className="admin-section-heading">
            <div>
              <span className="admin-greeting">
                LAYOUT CONFIGURATION
              </span>

              <h2>Parking Layout</h2>

              <p>
                Upload a JSON file to configure your parking area,
                gates, roads and parking spaces.
              </p>
            </div>
          </div>

          <div className="layout-upload-card">

            <div className="layout-upload-icon">
              ◈
            </div>

            <h3>Import Parking Layout</h3>

            <p className="layout-upload-description">
              Select your parking layout JSON file. Slotify will
              validate the structure before importing it.
            </p>

            <label
              htmlFor="parking-layout-file"
              className="layout-file-dropzone"
            >
              <span className="layout-file-icon">↑</span>

              <strong>
                Click to select your JSON file
              </strong>

              <span>
                Supported format: .json
              </span>

              <input
                ref={fileInputRef}
                id="parking-layout-file"
                type="file"
                accept=".json,application/json"
                onChange={handleLayoutFileChange}
                hidden
              />
            </label>

            {layoutFile && layoutData && (
              <div className="layout-file-preview">

                <div className="layout-file-details">
                  <div className="layout-json-icon">
                    JSON
                  </div>

                  <div>
                    <strong>{layoutFile.name}</strong>

                    <span>
                      {(layoutFile.size / 1024).toFixed(1)} KB · Valid JSON structure
                    </span>
                  </div>

                  <button
                    type="button"
                    className="layout-remove-btn"
                    onClick={clearLayoutFile}
                    disabled={layoutUploading}
                    aria-label="Remove selected file"
                  >
                    ×
                  </button>
                </div>

                <div className="layout-preview-heading">
                  <strong>Layout Preview</strong>
                  <span>{layoutData.parkingArea.name}</span>
                </div>

                <div className="layout-preview-stats">

                  <div>
                    <strong>{layoutData.slots.length}</strong>
                    <span>Parking Slots</span>
                  </div>

                  <div>
                    <strong>{layoutData.gates.length}</strong>
                    <span>Gates</span>
                  </div>

                  <div>
                    <strong>{layoutData.roads.nodes.length}</strong>
                    <span>Road Nodes</span>
                  </div>

                  <div>
                    <strong>{layoutData.roads.edges.length}</strong>
                    <span>Connections</span>
                  </div>

                </div>

                <div className="layout-dimensions">
                  <span>Parking Area Dimensions</span>

                  <strong>
                    {layoutData.parkingArea.width} × {layoutData.parkingArea.height}
                  </strong>
                </div>

                <div className="layout-gates-preview">
                  <span>Configured Gates</span>

                  {layoutData.gates.map((gate) => (
                    <span className="layout-gate-tag" key={gate.id}>
                      {gate.name}
                    </span>
                  ))}
                </div>

              </div>
            )}

            {layoutError && (
              <div className="layout-feedback layout-feedback-error">
                {layoutError}
              </div>
            )}

            {layoutMessage && (
              <div className="layout-feedback layout-feedback-success">
                {layoutMessage}
              </div>
            )}

            <div className="layout-upload-actions">

              <button
                type="button"
                className="layout-import-btn"
                onClick={handleLayoutUpload}
                disabled={!layoutData || layoutUploading}
              >
                {layoutUploading
                  ? "Importing Layout..."
                  : "Import Parking Layout"}
              </button>

              <span>
                Your existing parking layout will not be overwritten.
              </span>

            </div>

          </div>
        </section>

        {/* SLOT MANAGEMENT */}

        <section id="slots" className="admin-section">

          <div className="admin-section-heading">
            <div>
              <span className="admin-greeting">
                PARKING MANAGEMENT
              </span>

              <h2>Manage Parking Slots</h2>

              <p>
                Add, edit and manage your parking spaces.
              </p>
            </div>

            <button
              className="admin-add-btn"
              onClick={openAddForm}
            >
              + Add New Slot
            </button>
          </div>

          {error && <p className="auth-error">{error}</p>}

          <div className="admin-toolbar">
            <input
              type="text"
              placeholder="Search by slot or zone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="All">All Statuses</option>
              <option value="Available">Available</option>
              <option value="Occupied">Occupied</option>
              <option value="Maintenance">Maintenance</option>
            </select>
          </div>

          {/* SLOT TABLE */}

          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Slot Number</th>
                  <th>Type</th>
                  <th>Zone</th>
                  <th>Price / Hour</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="6" className="empty-slots">
                      Loading parking slots...
                    </td>
                  </tr>
                ) : (
                  filteredSlots.map((slot) => (
                    <tr key={slot.id}>
                      <td>
                        <strong>{slot.number}</strong>
                      </td>

                      <td>{slot.type}</td>
                      <td>{slot.zone}</td>
                      <td>₹{slot.price}</td>

                      <td>
                        <span
                          className={`slot-status ${slot.status.toLowerCase()}`}
                        >
                          {slot.status}
                        </span>
                      </td>

                      <td>
                        <div className="slot-actions">
                          <button
                            className="edit-btn"
                            onClick={() => openEditForm(slot)}
                          >
                            Edit
                          </button>

                          <button
                            className="delete-btn"
                            onClick={() => handleDelete(slot.id)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}

                {!loading && filteredSlots.length === 0 && (
                  <tr>
                    <td colSpan="6" className="empty-slots">
                      No parking slots found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

        </section>

        {/* BOOKING MANAGEMENT */}

        <section id="bookings" className="admin-section admin-bookings">

          <div className="admin-section-heading">
            <div>
              <span className="admin-greeting">
                RESERVATION MANAGEMENT
              </span>

              <h2>Booking Management</h2>

              <p>
                View and monitor all customer parking bookings.
              </p>
            </div>

            <button
              className="admin-add-btn"
              onClick={fetchBookings}
              disabled={bookingsLoading}
            >
              {bookingsLoading ? "Refreshing..." : "↻ Refresh"}
            </button>
          </div>

          {/* BOOKING STATISTICS */}

          <div className="admin-stats">

            <div className="admin-stat-card">
              <span>Total Bookings</span>
              <h2>{totalBookings}</h2>
              <small>All reservations</small>
            </div>

            <div className="admin-stat-card">
              <span>Confirmed</span>
              <h2 className="stat-green">{confirmedBookings}</h2>
              <small>Awaiting check-in</small>
            </div>

            <div className="admin-stat-card">
              <span>Checked In</span>
              <h2 className="stat-orange">{checkedInBookings}</h2>
              <small>Vehicles currently parked</small>
            </div>

            <div className="admin-stat-card">
              <span>Completed</span>
              <h2>{completedBookings}</h2>
              <small>Finished bookings</small>
            </div>

          </div>

          {/* BOOKING SEARCH AND FILTER */}

          <div className="admin-toolbar">
            <input
              type="text"
              placeholder="Search customer, email, slot or date..."
              value={bookingSearch}
              onChange={(e) => setBookingSearch(e.target.value)}
            />

            <select
              value={bookingFilter}
              onChange={(e) => setBookingFilter(e.target.value)}
            >
              <option value="All">All Bookings</option>
              <option value="reserved">Reserved</option>
              <option value="confirmed">Confirmed</option>
              <option value="checked_in">Checked In</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          {bookingsError && (
            <p className="auth-error">{bookingsError}</p>
          )}

          {/* BOOKINGS TABLE */}

          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Email</th>
                  <th>Slot</th>
                  <th>Booking Date</th>
                  <th>Time</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {bookingsLoading ? (
                  <tr>
                    <td colSpan="6" className="empty-slots">
                      Loading bookings...
                    </td>
                  </tr>
                ) : (
                  filteredBookings.map((booking) => (
                    <tr key={booking._id}>
                      <td>
                        <strong>
                          {booking.userId?.name || "Unknown Customer"}
                        </strong>
                      </td>

                      <td>
                        {booking.userId?.email || "Unavailable"}
                      </td>

                      <td>
                        <strong>{booking.slotId}</strong>
                      </td>

                      <td>{formatDate(booking.bookingDate)}</td>

                      <td>
                        {booking.startTime} - {booking.endTime}
                      </td>

                      <td>
                        <span
                          className={`slot-status ${booking.status}`}
                        >
                          {booking.status.replace("_", " ")}
                        </span>
                      </td>
                    </tr>
                  ))
                )}

                {!bookingsLoading && filteredBookings.length === 0 && (
                  <tr>
                    <td colSpan="6" className="empty-slots">
                      No bookings found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

        </section>

      </main>

      {/* ADD / EDIT SLOT MODAL */}

      {showForm && (
        <div className="admin-modal-overlay">
          <div className="admin-modal">

            <div className="modal-heading">
              <div>
                <span className="admin-greeting">
                  SLOT MANAGEMENT
                </span>

                <h2>
                  {editingSlot ? "Edit Parking Slot" : "Add New Slot"}
                </h2>
              </div>

              <button
                className="modal-close"
                onClick={() => setShowForm(false)}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>

              <label>Slot Number</label>

              <input
                type="text"
                value={formData.number}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    number: e.target.value,
                  })
                }
                placeholder="e.g. A-05"
                required
                disabled={Boolean(editingSlot)}
              />

              <label>Vehicle Type</label>

              <select
                value={formData.type}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    type: e.target.value,
                  })
                }
              >
                <option value="Car">Car</option>
                <option value="Bike">Bike</option>
              </select>

              <label>Zone</label>

              <input
                type="text"
                value={formData.zone}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    zone: e.target.value,
                  })
                }
                placeholder="e.g. Zone A"
                required
              />

              <label>Price per Hour (₹)</label>

              <input
                type="number"
                min="0"
                value={formData.price}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    price: e.target.value,
                  })
                }
                placeholder="40"
                required
              />

              <label>Status</label>

              <select
                value={formData.status}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    status: e.target.value,
                  })
                }
              >
                <option value="Available">Available</option>
                <option value="Occupied">Occupied</option>
                <option value="Maintenance">Maintenance</option>
              </select>

              <div className="modal-actions">
                <button
                  type="button"
                  className="modal-cancel"
                  onClick={() => setShowForm(false)}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="admin-add-btn"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingSlot
                      ? "Save Changes"
                      : "Create Slot"}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}

export default Admin;
