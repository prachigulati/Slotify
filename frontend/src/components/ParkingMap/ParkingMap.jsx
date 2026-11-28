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

function getDistance(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

// Dijkstra's shortest-path algorithm.
function findShortestPath(roads, startId, endId) {
  const nodes = roads?.nodes || [];
  const edges = roads?.edges || [];

  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const graph = new Map(nodes.map((node) => [node.id, []]));

  if (!nodeMap.has(startId) || !nodeMap.has(endId)) {
    return null;
  }

  edges.forEach((edge) => {
    const from = nodeMap.get(edge.from);
    const to = nodeMap.get(edge.to);

    if (!from || !to) return;

    const weight = edge.distance ?? getDistance(from, to);

    graph.get(edge.from).push({ nodeId: edge.to, weight });

    if (edge.bidirectional !== false) {
      graph.get(edge.to).push({ nodeId: edge.from, weight });
    }
  });

  const distances = new Map();
  const previous = new Map();
  const visited = new Set();

  nodes.forEach((node) => distances.set(node.id, Infinity));
  distances.set(startId, 0);

  while (visited.size < nodes.length) {
    let current = null;
    let smallestDistance = Infinity;

    for (const [nodeId, value] of distances) {
      if (!visited.has(nodeId) && value < smallestDistance) {
        current = nodeId;
        smallestDistance = value;
      }
    }

    if (current === null) break;
    if (current === endId) break;

    visited.add(current);

    for (const neighbor of graph.get(current) || []) {
      if (visited.has(neighbor.nodeId)) continue;

      const newDistance = distances.get(current) + neighbor.weight;

      if (newDistance < distances.get(neighbor.nodeId)) {
        distances.set(neighbor.nodeId, newDistance);
        previous.set(neighbor.nodeId, current);
      }
    }
  }

  if (!Number.isFinite(distances.get(endId))) {
    return null;
  }

  const path = [];
  let current = endId;

  while (current !== undefined) {
    path.unshift(current);

    if (current === startId) break;

    current = previous.get(current);
  }

  if (path[0] !== startId) return null;

  return {
    nodeIds: path,
    nodes: path.map((id) => nodeMap.get(id)),
    distance: distances.get(endId),
  };
}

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

// "A-001" -> "1": the zone is shown elsewhere, so the map stays readable.
const getSlotLabel = (slot) => {
  const part = String(slot.slotNumber || "").split("-").pop();
  return /^\d+$/.test(part) ? String(Number(part)) : part;
};

const zoneName = (zone) => (zone.length <= 2 ? `Zone ${zone}` : zone);

const rupees = (value) => `₹${Number(value ?? 0).toLocaleString("en-IN")}`;

/* ---------- icons ---------- */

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

/* ---------- component ---------- */

function ParkingMap({
  slots = [],
  loading = false,
  error = "",
  onBookSlot,
}) {
  const [layout, setLayout] = useState(null);
  const [layoutLoading, setLayoutLoading] = useState(true);
  const [layoutError, setLayoutError] = useState("");

  const [selectedGate, setSelectedGate] = useState("G1");
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [route, setRoute] = useState(null);
  const [routeMessage, setRouteMessage] = useState("");
  const [zoom, setZoom] = useState(1);
  const [zoneFocus, setZoneFocus] = useState("all");

  const fetchLayout = useCallback(async (signal) => {
    try {
      setLayoutLoading(true);
      setLayoutError("");

      const token = localStorage.getItem("slotifyToken");

      if (!token) {
        throw new Error("Please log in to view the parking map.");
      }

      const response = await fetch(`${API_URL}/layout`, {
        headers: { Authorization: `Bearer ${token}` },
        signal,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load parking layout.");
      }

      setLayout({
        ...data.layout,
        slots: data.slots || [],
      });
    } catch (err) {
      if (err.name !== "AbortError") {
        setLayoutError(err.message || "Could not load parking map.");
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

  const mapSlots = useMemo(() => {
    if (!layout) return [];

    const availabilityMap = new Map(
      slots.map((slot) => [slot.slotNumber, slot])
    );

    return (layout.slots || []).map((mapSlot) => {
      const availability = availabilityMap.get(mapSlot.slotNumber);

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

  const gates = layout?.gates || [];
  const roads = layout?.roads || { nodes: [], edges: [] };
  const nodes = roads.nodes || [];
  const edges = roads.edges || [];
  const nodeMap = useMemo(
    () => new Map(nodes.map((node) => [node.id, node])),
    [nodes]
  );

  const selectedGateData = gates.find((gate) => gate.id === selectedGate);

  const counts = useMemo(() => {
    const result = { available: 0, booked: 0, maintenance: 0 };
    mapSlots.forEach((slot) => {
      result[getSlotState(slot)] += 1;
    });
    return result;
  }, [mapSlots]);

  const zones = useMemo(
    () => [...new Set(mapSlots.map(getSlotZone).filter(Boolean))].sort(),
    [mapSlots]
  );

  const availableSlots = useMemo(
    () => mapSlots.filter((slot) => getSlotState(slot) === "available"),
    [mapSlots]
  );

  const selectedSlotData = mapSlots.find(
    (slot) => slot.slotNumber === selectedSlot
  );
  const selectedState = selectedSlotData
    ? getSlotState(selectedSlotData)
    : null;
  const selectedRoadNode = nodeMap.get(selectedSlotData?.roadNodeId);

  // Slots are drawn as translate(x,y) rotate(r), so the centre of a rotated
  // slot is not simply x + width/2, y + height/2. Rotate the offset too.
  const selectedSlotCenter = useMemo(() => {
    if (!selectedSlotData) return null;

    const angle = ((selectedSlotData.rotation || 0) * Math.PI) / 180;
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

  const clearSelection = () => {
    setSelectedSlot(null);
    setRoute(null);
    setRouteMessage("");
  };

  const handleGateChange = (gateId) => {
    setSelectedGate(gateId);
    clearSelection();
  };

  const handleFindNearest = () => {
    if (loading || error) {
      setRouteMessage("Wait until availability has loaded for your time.");
      return;
    }

    if (!selectedGateData) {
      setRouteMessage("Choose a starting gate first.");
      return;
    }

    if (availableSlots.length === 0) {
      setSelectedSlot(null);
      setRoute(null);
      setRouteMessage("No spaces are free for this date and time.");
      return;
    }

    let nearestSlot = null;
    let shortestPath = null;

    availableSlots.forEach((slot) => {
      const path = findShortestPath(
        roads,
        selectedGateData.nodeId,
        slot.roadNodeId
      );

      if (path && (!shortestPath || path.distance < shortestPath.distance)) {
        nearestSlot = slot;
        shortestPath = path;
      }
    });

    if (!nearestSlot || !shortestPath) {
      setSelectedSlot(null);
      setRoute(null);
      setRouteMessage("No free space can be reached from this gate.");
      return;
    }

    setSelectedSlot(nearestSlot.slotNumber);
    setRoute(shortestPath);
    setRouteMessage(
      `Nearest free space to ${selectedGateData.name} is ${nearestSlot.slotNumber}.`
    );
  };

  const handleSlotClick = (slot) => {
    setSelectedSlot(slot.slotNumber);
    setRouteMessage("");

    if (!selectedGateData) {
      setRoute(null);
      return;
    }

    const path = findShortestPath(
      roads,
      selectedGateData.nodeId,
      slot.roadNodeId
    );

    setRoute(path);

    if (!path) {
      setRouteMessage("No route is available to this space.");
    }
  };

  const routePoints = route?.nodes
    ?.map((node) => `${node.x},${node.y}`)
    .join(" ");

  /* ---------- loading / error ---------- */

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

  if (layoutError) {
    return (
      <section className="pmap">
        <div className="pmap-state">
          <p className="pmap-state-error">{layoutError}</p>
          <button
            type="button"
            className="pmap-btn pmap-btn-primary"
            onClick={() => fetchLayout(new AbortController().signal)}
          >
            Try again
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="pmap">
      {/* TOOLBAR */}
      <div className="pmap-toolbar">
        <div className="pmap-gate-select">
          <label htmlFor="map-gate">Start from</label>
          <select
            id="map-gate"
            value={selectedGate}
            onChange={(event) => handleGateChange(event.target.value)}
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
          disabled={loading || Boolean(error)}
        >
          <TargetIcon />
          Find nearest free space
        </button>

        <span className="pmap-status" role="status">
          <span className={`pmap-dot ${loading ? "is-busy" : ""}`} />
          {loading ? "Updating availability…" : `${counts.available} free now`}
        </span>
      </div>

      <div className="pmap-body">
        {/* MAP */}
        <div className="pmap-canvas">
          <div className="pmap-tools">
            {zones.length > 1 ? (
              <div className="pmap-zones" role="group" aria-label="Highlight a zone">
                <button
                  type="button"
                  className={`pmap-chip ${zoneFocus === "all" ? "is-active" : ""}`}
                  onClick={() => setZoneFocus("all")}
                >
                  All
                </button>
                {zones.map((z) => (
                  <button
                    key={z}
                    type="button"
                    className={`pmap-chip ${zoneFocus === z ? "is-active" : ""}`}
                    onClick={() => setZoneFocus(z)}
                  >
                    {zoneName(z)}
                  </button>
                ))}
              </div>
            ) : (
              <span />
            )}

            <div className="pmap-zoom" role="group" aria-label="Zoom">
              <button
                type="button"
                aria-label="Zoom out"
                disabled={zoom <= 1}
                onClick={() => setZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))}
              >
                −
              </button>
              <span>{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                aria-label="Zoom in"
                disabled={zoom >= 2.5}
                onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))}
              >
                +
              </button>
            </div>
          </div>

          <div className={`pmap-viewport ${error ? "is-stale" : ""}`}>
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

              {/* Road network */}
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

              {/* Navigation route */}
              {routePoints && (
                <>
                  <polyline points={routePoints} className="map-route-shadow" />
                  <polyline points={routePoints} className="map-route-line" />
                </>
              )}

              {/* Final road node to parking space (under the slots, so it
                  ends cleanly at the slot's edge) */}
              {route && selectedSlotCenter && selectedRoadNode && (
                <line
                  x1={selectedRoadNode.x}
                  y1={selectedRoadNode.y}
                  x2={selectedSlotCenter.x}
                  y2={selectedSlotCenter.y}
                  className="map-route-to-slot"
                />
              )}

              {/* Parking spaces */}
              {mapSlots.map((slot) => {
                const state = getSlotState(slot);
                const isSelected = selectedSlot === slot.slotNumber;
                const dimmed =
                  zoneFocus !== "all" && getSlotZone(slot) !== zoneFocus;
                const gap = Math.max(2, Math.min(slot.width, slot.height) * 0.06);
                const fontSize = Math.min(16, slot.width * 0.4);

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
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        handleSlotClick(slot);
                      }
                    }}
                  >
                    <title>
                      {`${slot.slotNumber} · ${STATE_LABELS[state]}${
                        state === "available" ? ` · ${rupees(slot.price)}/hr` : ""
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

              {/* Gates (drawn last so they are never hidden by spaces) */}
              {gates.map((gate) => {
                const node = nodeMap.get(gate.nodeId);

                if (!node) return null;

                const active = gate.id === selectedGate;
                const labelOnRight = node.x < layout.parkingArea.width / 2;
                const labelWidth = String(gate.name).length * 10 + 26;
                const labelX = labelOnRight ? 30 : -30 - labelWidth;

                return (
                  <g
                    key={gate.id}
                    className={`map-gate ${active ? "map-gate-selected" : ""}`}
                    transform={`translate(${node.x},${node.y})`}
                    onClick={() => handleGateChange(gate.id)}
                    role="button"
                    tabIndex={0}
                    aria-label={`Start from ${gate.name}`}
                    aria-pressed={active}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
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

                    <circle r="22" className="map-gate-circle" />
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

          <ul className="pmap-legend" aria-label="Map legend">
            <li>
              <i className="pmap-swatch" style={{ background: STATE_COLORS.available }} />
              Free <b>{counts.available}</b>
            </li>
            <li>
              <i className="pmap-swatch" style={{ background: STATE_COLORS.booked }} />
              Booked <b>{counts.booked}</b>
            </li>
            <li>
              <i className="pmap-swatch" style={{ background: STATE_COLORS.maintenance }} />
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
                <span className={`pmap-badge pmap-badge-${selectedState}`}>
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
                  <dd>{rupees(selectedSlotData.price)}/hr</dd>
                </div>
              </dl>

              {selectedState === "available" ? (
                <button
                  type="button"
                  className="pmap-btn pmap-btn-primary pmap-btn-block"
                  onClick={() => onBookSlot?.(selectedSlotData)}
                >
                  Reserve this space
                  <ArrowIcon />
                </button>
              ) : (
                <p className="pmap-unavailable">
                  This space can’t be reserved for your selected time. Pick a
                  green space instead.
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
                Tap a green space on the map to see its details and route from{" "}
                {selectedGateData?.name || "your gate"}, or let us find the
                closest one for you.
              </p>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}

export default ParkingMap;
