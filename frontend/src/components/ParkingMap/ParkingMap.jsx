
import { useCallback, useEffect, useMemo, useState } from "react";
import "./ParkingMap.css";

const API_URL = "http://localhost:5000/api/slots";

const STATE_COLORS = {
  available: "#22c55e",
  booked: "#ef4444",
  maintenance: "#f59e0b",
};

const STATE_LABELS = {
  available: "Free",
  booked: "Booked for this time",
  maintenance: "Under maintenance",
};

function getSlotState(slot) {
  if (slot.isActive === false || slot.status === "Maintenance") {
    return "maintenance";
  }

  if (slot.status === "Occupied" || !slot.available) {
    return "booked";
  }

  return "available";
}

const getSlotZone = (slot) =>
  slot.zone || (slot.slotNumber || "").split("-")[0];

const getSlotLabel = (slot) => {
  const part = String(slot.slotNumber || "").split("-").pop();
  return /^\d+$/.test(part) ? String(Number(part)) : part;
};

const zoneName = (zone) =>
  zone.length <= 2 ? `Zone ${zone}` : zone;

const rupees = (value) =>
  `₹${Number(value ?? 0).toLocaleString("en-IN")}`;

/* ---------- ICONS ---------- */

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

const TargetIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="8" />
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
  </Icon>
);

const PinIcon = () => (
  <Icon size={22}>
    <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </Icon>
);

const InfoIcon = () => (
  <Icon size={17}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </Icon>
);

const ArrowIcon = () => (
  <Icon size={16}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Icon>
);

/* ---------- COMPONENT ---------- */

function ParkingMap({
  slots = [],
  loading = false,
  error = "",
  date,
  startTime,
  endTime,
  onBookSlot,
}) {
  const [layout, setLayout] = useState(null);
  const [layoutLoading, setLayoutLoading] = useState(true);
  const [layoutError, setLayoutError] = useState("");

  const [selectedGate, setSelectedGate] = useState("G1");
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [route, setRoute] = useState(null);
  const [routeMessage, setRouteMessage] = useState("");
  const [routingLoading, setRoutingLoading] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [zoneFocus, setZoneFocus] = useState("all");

  /* ---------- API HELPER ---------- */

  const routingRequest = useCallback(async (endpoint, body) => {
    const token = localStorage.getItem("slotifyToken");

    if (!token) {
      throw new Error("Please log in to use parking navigation.");
    }

    const response = await fetch(
      `${API_URL}/routing/${endpoint}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.message ||
          data.error ||
          "Could not calculate the parking route."
      );
    }

    return data;
  }, []);

  /* ---------- FETCH PARKING LAYOUT ---------- */

  const fetchLayout = useCallback(async (signal) => {
    try {
      setLayoutLoading(true);
      setLayoutError("");

      const token = localStorage.getItem("slotifyToken");

      if (!token) {
        throw new Error("Please log in to view the parking map.");
      }

      const response = await fetch(`${API_URL}/layout`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        signal,
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to load parking layout."
        );
      }

      if (!data.layout) {
        throw new Error("Parking layout data was not found.");
      }

      setLayout({
        ...data.layout,
        parkingArea: data.layout.parkingArea || {
          width: 1000,
          height: 700,
        },
        gates: data.layout.gates || [],
        roads: data.layout.roads || {
          nodes: [],
          edges: [],
        },
        slots: data.slots || [],
      });
    } catch (err) {
      if (err.name !== "AbortError") {
        setLayoutError(
          err.message || "Could not load parking map."
        );
      }
    } finally {
      if (!signal?.aborted) {
        setLayoutLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    fetchLayout(controller.signal);

    return () => controller.abort();
  }, [fetchLayout]);

  /* ---------- COMBINE LAYOUT WITH AVAILABILITY ---------- */

  const mapSlots = useMemo(() => {
    if (!layout) return [];

    const availabilityMap = new Map(
      slots.map((slot) => [slot.slotNumber, slot])
    );

    return (layout.slots || []).map((mapSlot) => {
      const availability = availabilityMap.get(
        mapSlot.slotNumber
      );

      return {
        ...mapSlot,
        available: availability?.available ?? false,
        status: availability?.status ?? mapSlot.status,
        isActive: availability?.isActive ?? mapSlot.isActive,
        price: availability?.price ?? mapSlot.price,
        zone: availability?.zone ?? mapSlot.zone,
        type: availability?.type ?? mapSlot.type,
      };
    });
  }, [layout, slots]);

  /* ---------- LAYOUT DATA ---------- */

  const gates = layout?.gates || [];

  const roads = layout?.roads || {
    nodes: [],
    edges: [],
  };

  const nodes = roads.nodes || [];
  const edges = roads.edges || [];

  const nodeMap = useMemo(
    () => new Map(nodes.map((node) => [node.id, node])),
    [nodes]
  );

  const selectedGateData = gates.find(
    (gate) => gate.id === selectedGate
  );

  /* ---------- ENSURE A VALID DEFAULT GATE ---------- */

  useEffect(() => {
    if (!gates.length) return;

    const selectedGateExists = gates.some(
      (gate) => gate.id === selectedGate
    );

    if (!selectedGateExists) {
      setSelectedGate(gates[0].id);
    }
  }, [gates, selectedGate]);

  /* ---------- NORMALIZE JAVA ROUTING RESPONSE ---------- */

  const normalizeRoute = useCallback(
    (response) => {
      /*
        Backend /nearest response:

        {
          nearestSlot: { slotNumber, roadNodeId },
          path: {
            nodeIds: [],
            nodes: [],
            distance: 0
          }
        }

        Backend /path response:

        {
          path: {
            nodeIds: [],
            nodes: [],
            distance: 0
          }
        }

        Java returns nodes as RoadNode objects.
      */

      const payload = response?.data ?? response;

      const pathData =
        payload?.path ??
        payload?.route ??
        payload;

      if (!pathData || typeof pathData !== "object") {
        return null;
      }

      const rawNodes = Array.isArray(pathData.nodes)
        ? pathData.nodes
        : [];

      const rawNodeIds = Array.isArray(pathData.nodeIds)
        ? pathData.nodeIds
        : [];

      let resolvedNodes = rawNodes.map((node) => {
        if (typeof node === "string") {
          return nodeMap.get(node) || null;
        }

        if (
          node?.id &&
          Number.isFinite(Number(node.x)) &&
          Number.isFinite(Number(node.y))
        ) {
          return node;
        }

        if (node?.id) {
          return nodeMap.get(node.id) || null;
        }

        return null;
      });

      if (resolvedNodes.length === 0 && rawNodeIds.length > 0) {
        resolvedNodes = rawNodeIds.map(
          (id) => nodeMap.get(id) || null
        );
      }

      if (
        resolvedNodes.length === 0 ||
        resolvedNodes.some(
          (node) =>
            !node ||
            !Number.isFinite(Number(node.x)) ||
            !Number.isFinite(Number(node.y))
        )
      ) {
        console.error(
          "Invalid route nodes received:",
          pathData
        );

        return null;
      }

      const distance = Number(pathData.distance);

      return {
        ...pathData,
        nodeIds:
          rawNodeIds.length > 0
            ? rawNodeIds
            : resolvedNodes.map((node) => node.id),
        nodes: resolvedNodes,
        distance: Number.isFinite(distance) ? distance : 0,
      };
    },
    [nodeMap]
  );

  /* ---------- PARKING STATISTICS ---------- */

  const counts = useMemo(() => {
    const result = {
      available: 0,
      booked: 0,
      maintenance: 0,
    };

    mapSlots.forEach((slot) => {
      result[getSlotState(slot)] += 1;
    });

    return result;
  }, [mapSlots]);

  const zones = useMemo(
    () =>
      [...new Set(mapSlots.map(getSlotZone).filter(Boolean))].sort(),
    [mapSlots]
  );

  const availableSlots = useMemo(
    () =>
      mapSlots.filter(
        (slot) =>
          getSlotState(slot) === "available" &&
          slot.roadNodeId
      ),
    [mapSlots]
  );

  /* ---------- SELECTED PARKING SPACE ---------- */

  const selectedSlotData = mapSlots.find(
    (slot) => slot.slotNumber === selectedSlot
  );

  const selectedState = selectedSlotData
    ? getSlotState(selectedSlotData)
    : null;

  const selectedRoadNode = nodeMap.get(
    selectedSlotData?.roadNodeId
  );

  const selectedSlotCenter = useMemo(() => {
    if (!selectedSlotData) return null;

    const angle =
      ((selectedSlotData.rotation || 0) * Math.PI) / 180;

    const halfW = selectedSlotData.width / 2;
    const halfH = selectedSlotData.height / 2;

    return {
      x:
        selectedSlotData.x +
        halfW * Math.cos(angle) -
        halfH * Math.sin(angle),

      y:
        selectedSlotData.y +
        halfW * Math.sin(angle) +
        halfH * Math.cos(angle),
    };
  }, [selectedSlotData]);

  /* ---------- CLEAR SELECTION ---------- */

  const clearSelection = () => {
    setSelectedSlot(null);
    setRoute(null);
    setRouteMessage("");
    setRoutingLoading(false);
  };

  const handleGateChange = (gateId) => {
    setSelectedGate(gateId);
    clearSelection();
  };

  /* ---------- RESET ROUTE WHEN BOOKING PERIOD CHANGES ---------- */

  useEffect(() => {
    setSelectedSlot(null);
    setRoute(null);
    setRouteMessage("");
  }, [date, startTime, endTime]);

  /* ---------- ROUTING REQUEST VALIDATION ---------- */

  const validateRoutingContext = () => {
    if (!date || !startTime || !endTime) {
      setRouteMessage(
        "Please select a date, start time and end time first."
      );
      return false;
    }

    if (!selectedGateData?.nodeId) {
      setRouteMessage(
        "The selected gate is not connected to the road network."
      );
      return false;
    }

    if (loading || error) {
      setRouteMessage(
        "Wait until availability has loaded for your selected time."
      );
      return false;
    }

    return true;
  };

  /* ---------- FIND NEAREST AVAILABLE SLOT USING JAVA ---------- */

  const handleFindNearest = async () => {
    if (routingLoading) return;

    if (!validateRoutingContext()) return;

    if (availableSlots.length === 0) {
      setSelectedSlot(null);
      setRoute(null);
      setRouteMessage(
        "No spaces are free for this date and time."
      );
      return;
    }

    try {
      setRoutingLoading(true);
      setRoute(null);
      setSelectedSlot(null);

      setRouteMessage(
        "Finding the nearest available space..."
      );

      /*
        This matches backend/routes/slots.js exactly.

        Node fetches the layout and available slots,
        then sends the graph to Java.
      */

      const data = await routingRequest("nearest", {
        gateId: selectedGate,
        date,
        startTime,
        endTime,
      });

      const payload = data?.data ?? data;

      const nearestSlotNumber =
        payload?.nearestSlot?.slotNumber;

      const normalizedPath = normalizeRoute(data);

      if (!nearestSlotNumber || !normalizedPath) {
        console.error(
          "Invalid nearest-route response:",
          data
        );

        throw new Error(
          payload?.message ||
            "The routing service did not return a valid nearest parking route."
        );
      }

      const nearestSlot = mapSlots.find(
        (slot) => slot.slotNumber === nearestSlotNumber
      );

      if (!nearestSlot) {
        throw new Error(
          "The nearest parking space could not be found on the map."
        );
      }

      if (getSlotState(nearestSlot) !== "available") {
        throw new Error(
          "The nearest space is no longer available for this time."
        );
      }

      setSelectedSlot(nearestSlot.slotNumber);
      setRoute(normalizedPath);

      setRouteMessage(
        `Nearest free space to ${selectedGateData.name} is ${nearestSlot.slotNumber}.`
      );
    } catch (err) {
      console.error(
        "Find nearest parking route error:",
        err
      );

      setRoute(null);
      setSelectedSlot(null);

      setRouteMessage(
        err.message || "Could not find the nearest parking space."
      );
    } finally {
      setRoutingLoading(false);
    }
  };

  /* ---------- FIND ROUTE TO MANUALLY SELECTED SLOT USING JAVA ---------- */

  const handleSlotClick = async (slot) => {
    if (routingLoading) return;

    setSelectedSlot(slot.slotNumber);
    setRoute(null);
    setRouteMessage("");

    if (!selectedGateData?.nodeId) {
      setRouteMessage(
        "Choose a valid starting gate first."
      );
      return;
    }

    if (!date || !startTime || !endTime) {
      setRouteMessage(
        "Please select a date, start time and end time first."
      );
      return;
    }

    if (!slot.roadNodeId) {
      setRouteMessage(
        "This parking space is not connected to the road network."
      );
      return;
    }

    if (getSlotState(slot) !== "available") {
      setRouteMessage(
        "This space is not available for your selected date and time."
      );
      return;
    }

    try {
      setRoutingLoading(true);
      setRouteMessage("Calculating route...");

      /*
        This matches backend/routes/slots.js exactly.

        The backend needs only gateId and slotNumber.
        It retrieves the road network and sends the
        complete request to Java.
      */

      const data = await routingRequest("path", {
        gateId: selectedGate,
        slotNumber: slot.slotNumber,
      });

      const normalizedPath = normalizeRoute(data);

      if (!normalizedPath) {
        console.error(
          "Invalid parking path response:",
          data
        );

        throw new Error(
          "The routing service returned an invalid path. Check the backend response."
        );
      }

      setRoute(normalizedPath);

      setRouteMessage(
        `Route from ${selectedGateData.name} to ${slot.slotNumber}.`
      );
    } catch (err) {
      console.error("Parking route error:", err);

      setRoute(null);

      setRouteMessage(
        err.message || "No route is available to this space."
      );
    } finally {
      setRoutingLoading(false);
    }
  };

  /* ---------- ROUTE DRAWING ---------- */

  const routePoints = useMemo(() => {
    if (!route?.nodes?.length) return "";

    return route.nodes
      .map(
        (node) =>
          `${Number(node.x)},${Number(node.y)}`
      )
      .join(" ");
  }, [route]);

  /* ---------- LOADING ---------- */

  if (layoutLoading) {
    return (
      <section className="pmap">
        <div className="pmap-state" aria-busy="true">
          <div className="pmap-spinner" />
          <p>Loading parking map…</p>
        </div>
      </section>
    );
  }

  /* ---------- ERROR ---------- */

  if (layoutError) {
    return (
      <section className="pmap">
        <div className="pmap-state">
          <p className="pmap-state-error">
            {layoutError}
          </p>

          <button
            type="button"
            className="pmap-btn pmap-btn-primary"
            onClick={() =>
              fetchLayout(new AbortController().signal)
            }
          >
            Try again
          </button>
        </div>
      </section>
    );
  }

  /* ---------- MAIN UI ---------- */

  return (
    <section className="pmap">

      {/* TOOLBAR */}

      <div className="pmap-toolbar">
        <div className="pmap-gate-select">
          <label htmlFor="map-gate">Start from</label>

          <select
            id="map-gate"
            value={selectedGate}
            onChange={(event) =>
              handleGateChange(event.target.value)
            }
          >
            {gates.map((gate) => (
              <option key={gate.id} value={gate.id}>
                {gate.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="pmap-btn pmap-btn-primary"
          onClick={handleFindNearest}
          disabled={
            loading ||
            Boolean(error) ||
            routingLoading ||
            !selectedGateData ||
            !date ||
            !startTime ||
            !endTime
          }
        >
          <TargetIcon />

          {routingLoading
            ? "Calculating route..."
            : "Find nearest free space"}
        </button>

        <span className="pmap-status" role="status">
          <span
            className={`pmap-dot ${
              loading || routingLoading ? "is-busy" : ""
            }`}
          />

          {loading
            ? "Updating availability..."
            : `${counts.available} free for selected time`}
        </span>
      </div>

      <div className="pmap-body">

        {/* MAP */}

        <div className="pmap-canvas">

          <div className="pmap-tools">

            {zones.length > 1 ? (
              <div
                className="pmap-zones"
                role="group"
                aria-label="Highlight a zone"
              >
                <button
                  type="button"
                  className={`pmap-chip ${
                    zoneFocus === "all" ? "is-active" : ""
                  }`}
                  onClick={() => setZoneFocus("all")}
                >
                  All
                </button>

                {zones.map((zone) => (
                  <button
                    key={zone}
                    type="button"
                    className={`pmap-chip ${
                      zoneFocus === zone ? "is-active" : ""
                    }`}
                    onClick={() => setZoneFocus(zone)}
                  >
                    {zoneName(zone)}
                  </button>
                ))}
              </div>
            ) : (
              <span />
            )}

            <div
              className="pmap-zoom"
              role="group"
              aria-label="Zoom"
            >
              <button
                type="button"
                aria-label="Zoom out"
                disabled={zoom <= 1}
                onClick={() =>
                  setZoom((z) =>
                    Math.max(1, +(z - 0.25).toFixed(2))
                  )
                }
              >
                −
              </button>

              <span>{Math.round(zoom * 100)}%</span>

              <button
                type="button"
                aria-label="Zoom in"
                disabled={zoom >= 2.5}
                onClick={() =>
                  setZoom((z) =>
                    Math.min(2.5, +(z + 0.25).toFixed(2))
                  )
                }
              >
                +
              </button>
            </div>
          </div>

          <div
            className={`pmap-viewport ${
              error ? "is-stale" : ""
            }`}
          >
            <svg
              className="pmap-svg"
              style={{ width: `${zoom * 100}%` }}
              viewBox={`0 0 ${layout.parkingArea.width} ${layout.parkingArea.height}`}
              preserveAspectRatio="xMidYMid meet"
              role="img"
              aria-label="Interactive parking area map"
            >
              <rect
                x="0"
                y="0"
                width={layout.parkingArea.width}
                height={layout.parkingArea.height}
                rx="25"
                className="map-background"
              />

              {/* ROAD NETWORK */}

              {edges.map((edge, index) => {
                const from = nodeMap.get(edge.from);
                const to = nodeMap.get(edge.to);

                if (!from || !to) return null;

                return (
                  <g key={`road-${index}`}>
                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      className="map-road"
                    />

                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      className="map-road-center"
                    />
                  </g>
                );
              })}

              {/* JAVA-CALCULATED ROUTE */}

              {routePoints && (
                <>
                  <polyline
                    points={routePoints}
                    className="map-route-shadow"
                  />

                  <polyline
                    points={routePoints}
                    className="map-route-line"
                  />
                </>
              )}

              {/* CONNECTION FROM ROAD TO PARKING SPACE */}

              {route && selectedSlotCenter && selectedRoadNode && (
                <line
                  x1={selectedRoadNode.x}
                  y1={selectedRoadNode.y}
                  x2={selectedSlotCenter.x}
                  y2={selectedSlotCenter.y}
                  className="map-route-to-slot"
                />
              )}

              {/* PARKING SPACES */}

              {mapSlots.map((slot) => {
                const state = getSlotState(slot);

                const isSelected =
                  selectedSlot === slot.slotNumber;

                const dimmed =
                  zoneFocus !== "all" &&
                  getSlotZone(slot) !== zoneFocus;

                const gap = Math.max(
                  2,
                  Math.min(slot.width, slot.height) * 0.06
                );

                const fontSize = Math.min(
                  16,
                  slot.width * 0.4
                );

                return (
                  <g
                    key={slot.slotNumber}
                    transform={`translate(${slot.x},${slot.y}) rotate(${slot.rotation || 0})`}
                    className={`map-slot map-slot-${state} ${
                      isSelected ? "is-selected" : ""
                    } ${dimmed ? "is-dimmed" : ""}`}
                    onClick={() => handleSlotClick(slot)}
                    role="button"
                    tabIndex={dimmed ? -1 : 0}
                    aria-label={`Space ${slot.slotNumber}, ${STATE_LABELS[state]}`}
                    onKeyDown={(event) => {
                      if (
                        event.key === "Enter" ||
                        event.key === " "
                      ) {
                        event.preventDefault();
                        handleSlotClick(slot);
                      }
                    }}
                  >
                    <title>
                      {`${slot.slotNumber} · ${STATE_LABELS[state]}${
                        state === "available"
                          ? ` · ${rupees(slot.price)}/hr`
                          : ""
                      }`}
                    </title>

                    <rect
                      x={gap}
                      y={gap}
                      width={slot.width - gap * 2}
                      height={slot.height - gap * 2}
                      rx="5"
                      className="map-slot-rect"
                    />

                    <text
                      x={slot.width / 2}
                      y={slot.height / 2}
                      className="map-slot-label"
                      style={{ fontSize }}
                      textAnchor="middle"
                      dominantBaseline="central"
                    >
                      {getSlotLabel(slot)}
                    </text>

                    {isSelected && (
                      <rect
                        x="-4"
                        y="-4"
                        width={slot.width + 8}
                        height={slot.height + 8}
                        rx="8"
                        className="map-slot-selection"
                      />
                    )}
                  </g>
                );
              })}

              {/* GATES */}

              {gates.map((gate) => {
                const node = nodeMap.get(gate.nodeId);

                if (!node) return null;

                const active = gate.id === selectedGate;

                const labelOnRight =
                  node.x < layout.parkingArea.width / 2;

                const labelWidth =
                  String(gate.name).length * 10 + 26;

                const labelX = labelOnRight
                  ? 30
                  : -30 - labelWidth;

                return (
                  <g
                    key={gate.id}
                    className={`map-gate ${
                      active ? "map-gate-selected" : ""
                    }`}
                    transform={`translate(${node.x},${node.y})`}
                    onClick={() => handleGateChange(gate.id)}
                    role="button"
                    tabIndex={0}
                    aria-label={`Start from ${gate.name}`}
                    aria-pressed={active}
                    onKeyDown={(event) => {
                      if (
                        event.key === "Enter" ||
                        event.key === " "
                      ) {
                        event.preventDefault();
                        handleGateChange(gate.id);
                      }
                    }}
                  >
                    <rect
                      x={labelX}
                      y="-16"
                      width={labelWidth}
                      height="32"
                      rx="16"
                      className="map-gate-tag"
                    />

                    <text
                      x={labelX + labelWidth / 2}
                      y="0"
                      className="map-gate-label"
                      textAnchor="middle"
                      dominantBaseline="central"
                    >
                      {gate.name}
                    </text>

                    <circle
                      r="22"
                      className="map-gate-circle"
                    />

                    <text
                      y="0"
                      className="map-gate-icon"
                      textAnchor="middle"
                      dominantBaseline="central"
                    >
                      G
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* LEGEND */}

          <ul className="pmap-legend" aria-label="Map legend">
            <li>
              <i
                className="pmap-swatch"
                style={{
                  background: STATE_COLORS.available,
                }}
              />
              Free <b>{counts.available}</b>
            </li>

            <li>
              <i
                className="pmap-swatch"
                style={{
                  background: STATE_COLORS.booked,
                }}
              />
              Booked <b>{counts.booked}</b>
            </li>

            <li>
              <i
                className="pmap-swatch"
                style={{
                  background: STATE_COLORS.maintenance,
                }}
              />
              Maintenance <b>{counts.maintenance}</b>
            </li>

            <li>
              <i className="pmap-swatch pmap-swatch-route" />
              Route
            </li>
          </ul>
        </div>

        {/* SIDE PANEL */}

        <aside className="pmap-panel" aria-live="polite">

          {error && (
            <div className="pmap-note pmap-note-warn">
              <InfoIcon />
              <span>{error}</span>
            </div>
          )}

          {routeMessage && (
            <div className="pmap-note">
              <InfoIcon />
              <span>{routeMessage}</span>
            </div>
          )}

          {selectedSlotData ? (
            <div className="pmap-selected">

              <div className="pmap-selected-top">
                <div>
                  <small>Selected space</small>
                  <h3>{selectedSlotData.slotNumber}</h3>
                </div>

                <span
                  className={`pmap-badge pmap-badge-${selectedState}`}
                >
                  {STATE_LABELS[selectedState]}
                </span>
              </div>

              <dl className="pmap-facts">
                <div>
                  <dt>Zone</dt>
                  <dd>{selectedSlotData.zone || "—"}</dd>
                </div>

                <div>
                  <dt>Vehicle</dt>
                  <dd>{selectedSlotData.type || "Standard"}</dd>
                </div>

                <div>
                  <dt>Rate</dt>
                  <dd>
                    {rupees(selectedSlotData.price)}/hr
                  </dd>
                </div>

                {route && (
                  <div>
                    <dt>Route distance</dt>
                    <dd>
                      {Number(route.distance).toLocaleString(
                        "en-IN"
                      )}{" "}
                      units
                    </dd>
                  </div>
                )}
              </dl>

              {selectedState === "available" ? (
                <button
                  type="button"
                  className="pmap-btn pmap-btn-primary pmap-btn-block"
                  onClick={() =>
                    onBookSlot?.(selectedSlotData)
                  }
                >
                  Reserve this space
                  <ArrowIcon />
                </button>
              ) : (
                <p className="pmap-unavailable">
                  This space can’t be reserved for your selected
                  time. Pick a green space instead.
                </p>
              )}

              <button
                type="button"
                className="pmap-btn pmap-btn-ghost pmap-btn-block"
                onClick={clearSelection}
              >
                Clear selection
              </button>
            </div>
          ) : (
            <div className="pmap-empty">
              <span className="pmap-empty-icon">
                <PinIcon />
              </span>

              <h3>Pick a space</h3>

              <p>
                Tap a green space on the map to see its details
                and route from{" "}
                {selectedGateData?.name || "your gate"}, or let
                us find the closest one for you.
              </p>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}

export default ParkingMap;
