
const express = require("express");
const mongoose = require("mongoose");

const Slot = require("../models/Slot");
const Booking = require("../models/Booking");
const ParkingLayout = require("../models/ParkingLayout");

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const {
    checkSlotAvailability
} = require("../services/availabilityService");

const router = express.Router();

// ======================================================
// JAVA ROUTING SERVICE CONFIGURATION
// ======================================================

const JAVA_ROUTING_URL =
    process.env.JAVA_ROUTING_URL || "http://localhost:8080";

// ======================================================
// HELPER: Send routing request to Java.
// ======================================================

async function callJavaRouting(endpoint, payload) {
    if (typeof fetch !== "function") {
        throw new Error(
            "Node.js 18 or later is required for the built-in fetch API."
        );
    }

    const response = await fetch(
        `${JAVA_ROUTING_URL}/api/routing/${endpoint}`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(15000)
        }
    );

    const responseText = await response.text();

    let data = {};

    try {
        data = responseText ? JSON.parse(responseText) : {};
    } catch {
        throw new Error("Java routing service returned an invalid response.");
    }

    if (!response.ok) {
        const error = new Error(
            data.message || "Java routing service could not calculate the route."
        );

        error.statusCode = response.status;
        throw error;
    }

    return data;
}

// ======================================================
// HELPER: Load the saved parking layout.
// ======================================================

async function getParkingLayout() {
    const layout = await ParkingLayout.findOne({
        key: "main"
    }).lean();

    if (!layout) {
        const error = new Error(
            "Parking layout has not been configured yet."
        );

        error.statusCode = 404;
        throw error;
    }

    if (
        !layout.roads ||
        !Array.isArray(layout.roads.nodes) ||
        !Array.isArray(layout.roads.edges)
    ) {
        const error = new Error(
            "Parking road network is not configured correctly."
        );

        error.statusCode = 400;
        throw error;
    }

    return layout;
}

// ======================================================
// HELPER: Validate gate and find its starting node.
// ======================================================

function getGate(layout, gateId) {
    const gate = layout.gates.find(
        item => item.id === gateId
    );

    if (!gate) {
        const error = new Error("Selected parking gate was not found.");
        error.statusCode = 404;
        throw error;
    }

    return gate;
}

// ======================================================
// GET: Check availability for a selected date and time.
// ======================================================

router.get("/availability", authMiddleware, async (req, res) => {
    try {
        const { date, startTime, endTime } = req.query;

        if (!date || !startTime || !endTime) {
            return res.status(400).json({
                message: "Date, start time and end time are required."
            });
        }

        const slots = await Slot.find().sort({ slotNumber: 1 });

        const availability = await Promise.all(
            slots.map(async (slot) => {
                const result = await checkSlotAvailability({
                    slotNumber: slot.slotNumber,
                    bookingDate: date,
                    startTime,
                    endTime
                });

                return {
                    slotNumber: slot.slotNumber,
                    type: slot.type,
                    zone: slot.zone,
                    price: slot.price,
                    status: slot.status,
                    isActive: slot.isActive !== false,
                    x: slot.x,
                    y: slot.y,
                    width: slot.width,
                    height: slot.height,
                    rotation: slot.rotation,
                    roadNodeId: slot.roadNodeId,
                    available: result.available,
                    reason: result.reason
                };
            })
        );

        return res.status(200).json({
            date,
            startTime,
            endTime,
            totalSlots: availability.length,
            availableSlots: availability.filter(
                slot => slot.available
            ).length,
            slots: availability
        });

    } catch (error) {
        console.error("Availability check error:", error.message);

        return res.status(500).json({
            message: "Could not check parking availability."
        });
    }
});

// ======================================================
// GET: View all parking slots.
// ======================================================

router.get("/", authMiddleware, async (req, res) => {
    try {
        const slots = await Slot.find().sort({ slotNumber: 1 });

        return res.status(200).json({ slots });

    } catch (error) {
        console.error("Fetch slots error:", error.message);

        return res.status(500).json({
            message: "Could not load parking slots."
        });
    }
});

// ======================================================
// Admin-only middleware.
// ======================================================

const adminOnly = [
    authMiddleware,
    roleMiddleware("admin")
];

// ======================================================
// GET: Fetch saved parking layout and mapped slots.
// ======================================================

router.get("/layout", authMiddleware, async (req, res) => {
    try {
        const layout = await ParkingLayout.findOne({
            key: "main"
        }).lean();

        if (!layout) {
            return res.status(404).json({
                message: "Parking layout has not been configured yet."
            });
        }

        const slots = await Slot.find({
            x: { $exists: true },
            y: { $exists: true },
            roadNodeId: { $exists: true }
        })
            .select(
                "slotNumber type zone price status isActive x y width height rotation roadNodeId"
            )
            .sort({ slotNumber: 1 })
            .lean();

        return res.status(200).json({
            message: "Parking layout fetched successfully.",
            layout: {
                version: layout.version,
                parkingArea: layout.parkingArea,
                gates: layout.gates,
                roads: layout.roads
            },
            slots
        });

    } catch (error) {
        console.error("Fetch parking layout error:", error);

        return res.status(500).json({
            message: "Could not fetch parking layout."
        });
    }
});

// ======================================================
// POST: Find nearest available parking slot using Java.
// ======================================================

router.post("/routing/nearest", authMiddleware, async (req, res) => {
    try {
        const {
            gateId,
            date,
            startTime,
            endTime
        } = req.body;

        // 1. Validate request.

        if (
            !gateId ||
            !date ||
            !startTime ||
            !endTime
        ) {
            return res.status(400).json({
                message: "Gate, date, start time and end time are required."
            });
        }

        // 2. Load parking layout.

        const layout = await getParkingLayout();

        // 3. Find selected gate.

        const gate = getGate(layout, gateId);

        // 4. Fetch mapped parking slots.

        const slots = await Slot.find({
            x: { $exists: true },
            y: { $exists: true },
            roadNodeId: { $exists: true }
        }).lean();

        // 5. Check actual availability for the selected time.

        const availabilityResults = await Promise.all(
            slots.map(async (slot) => {
                if (
                    slot.status !== "Available" ||
                    slot.isActive === false ||
                    !slot.roadNodeId
                ) {
                    return null;
                }

                const availability = await checkSlotAvailability({
                    slotNumber: slot.slotNumber,
                    bookingDate: date,
                    startTime,
                    endTime
                });

                if (!availability.available) {
                    return null;
                }

                return {
                    slotNumber: slot.slotNumber,
                    roadNodeId: slot.roadNodeId
                };
            })
        );

        const availableTargets = availabilityResults.filter(Boolean);

        // 6. Handle no available slots.

        if (availableTargets.length === 0) {
            return res.status(200).json({
                message: "No parking spaces are available for this date and time.",
                nearestSlot: null,
                path: null
            });
        }

        // 7. Prepare request for Java Dijkstra service.

        const javaRequest = {
            startNodeId: gate.nodeId,
            nodes: layout.roads.nodes,
            edges: layout.roads.edges,
            targets: availableTargets
        };

        // 8. Calculate nearest available slot using Java.

        const result = await callJavaRouting(
            "nearest",
            javaRequest
        );

        // 9. Return result to React.

        return res.status(200).json({
            message: "Nearest available parking slot found successfully.",
            gate: {
                id: gate.id,
                name: gate.name,
                nodeId: gate.nodeId
            },
            availableSlotsChecked: availableTargets.length,
            nearestSlot: result.nearestSlot,
            path: result.path
        });

    } catch (error) {
        console.error("Nearest parking route error:", error);

        return res.status(error.statusCode || 502).json({
            message:
                error.message ||
                "Could not calculate the nearest parking slot.",
            service: "Java Routing Service"
        });
    }
});

// ======================================================
// POST: Find route to a particular parking slot using Java.
// ======================================================

router.post("/routing/path", authMiddleware, async (req, res) => {
    try {
        const {
            gateId,
            slotNumber
        } = req.body;

        // 1. Validate request.

        if (!gateId || !slotNumber) {
            return res.status(400).json({
                message: "Gate ID and slot number are required."
            });
        }

        // 2. Load parking layout.

        const layout = await getParkingLayout();

        // 3. Find selected gate.

        const gate = getGate(layout, gateId);

        // 4. Find selected parking slot.

        const slot = await Slot.findOne({
            slotNumber,
            x: { $exists: true },
            y: { $exists: true },
            roadNodeId: { $exists: true }
        }).lean();

        if (!slot) {
            return res.status(404).json({
                message: "Mapped parking slot was not found."
            });
        }

        // 5. Prepare Java request.

        const javaRequest = {
            startNodeId: gate.nodeId,
            targetNodeId: slot.roadNodeId,
            nodes: layout.roads.nodes,
            edges: layout.roads.edges
        };

        // 6. Calculate shortest path using Java.

        const result = await callJavaRouting(
            "path",
            javaRequest
        );

        // 7. Return route.

        return res.status(200).json({
            message: "Parking route calculated successfully.",
            gate: {
                id: gate.id,
                name: gate.name,
                nodeId: gate.nodeId
            },
            slot: {
                slotNumber: slot.slotNumber,
                roadNodeId: slot.roadNodeId
            },
            path: result.path
        });

    } catch (error) {
        console.error("Parking path error:", error);

        return res.status(error.statusCode || 502).json({
            message:
                error.message ||
                "Could not calculate the parking route.",
            service: "Java Routing Service"
        });
    }
});

// ======================================================
// POST: Import complete parking layout from JSON.
// ======================================================

router.post("/import-layout", ...adminOnly, async (req, res) => {
    const session = await mongoose.startSession();

    try {
        const layout = req.body;

        // 1. Validate main JSON structure.

        if (
            !layout ||
            typeof layout !== "object" ||
            Array.isArray(layout) ||
            layout.version !== 1 ||
            !layout.parkingArea ||
            !Array.isArray(layout.gates) ||
            !Array.isArray(layout.slots) ||
            !layout.roads ||
            !Array.isArray(layout.roads.nodes) ||
            !Array.isArray(layout.roads.edges)
        ) {
            return res.status(400).json({
                message: "Invalid parking layout JSON structure."
            });
        }

        const { parkingArea, gates, slots, roads } = layout;

        // 2. Prevent excessively large imports.

        if (
            slots.length > 2000 ||
            gates.length > 20 ||
            roads.nodes.length > 5000 ||
            roads.edges.length > 10000
        ) {
            return res.status(400).json({
                message: "The parking layout exceeds the allowed import limits."
            });
        }

        // 3. Validate parking area.

        if (
            typeof parkingArea.name !== "string" ||
            !parkingArea.name.trim() ||
            !Number.isFinite(parkingArea.width) ||
            !Number.isFinite(parkingArea.height) ||
            parkingArea.width <= 0 ||
            parkingArea.height <= 0 ||
            parkingArea.width > 10000 ||
            parkingArea.height > 10000
        ) {
            return res.status(400).json({
                message: "Invalid parking area name or dimensions."
            });
        }

        if (
            gates.length === 0 ||
            slots.length === 0 ||
            roads.nodes.length === 0 ||
            roads.edges.length === 0
        ) {
            return res.status(400).json({
                message: "The layout must contain gates, slots, road nodes and road connections."
            });
        }

        // 4. Validate road nodes.

        const nodeMap = new Map();

        for (const node of roads.nodes) {
            if (
                !node ||
                typeof node.id !== "string" ||
                !node.id.trim() ||
                !Number.isFinite(node.x) ||
                !Number.isFinite(node.y) ||
                node.x < 0 ||
                node.y < 0 ||
                node.x > parkingArea.width ||
                node.y > parkingArea.height ||
                nodeMap.has(node.id)
            ) {
                return res.status(400).json({
                    message: "Invalid or duplicate road node."
                });
            }

            nodeMap.set(node.id, node);
        }

        // 5. Validate gates.

        const gateIds = new Set();

        for (const gate of gates) {
            if (
                !gate ||
                typeof gate.id !== "string" ||
                !gate.id.trim() ||
                typeof gate.name !== "string" ||
                !gate.name.trim() ||
                typeof gate.nodeId !== "string" ||
                !nodeMap.has(gate.nodeId) ||
                gateIds.has(gate.id)
            ) {
                return res.status(400).json({
                    message: "Invalid gate details or gate road-node connection."
                });
            }

            gateIds.add(gate.id);
        }

        // 6. Validate road connections.

        for (const edge of roads.edges) {
            if (
                !edge ||
                typeof edge.from !== "string" ||
                typeof edge.to !== "string" ||
                !nodeMap.has(edge.from) ||
                !nodeMap.has(edge.to) ||
                edge.from === edge.to ||
                (
                    edge.bidirectional !== undefined &&
                    typeof edge.bidirectional !== "boolean"
                ) ||
                (
                    edge.distance !== undefined &&
                    (
                        !Number.isFinite(edge.distance) ||
                        edge.distance <= 0
                    )
                )
            ) {
                return res.status(400).json({
                    message: "Invalid road connection. Check the connected node IDs and distance."
                });
            }
        }

        // 7. Validate slots and detect duplicates.

        const slotNumbers = new Set();
        const slotDocuments = [];

        for (const slot of slots) {
            if (
                !slot ||
                typeof slot.slotNumber !== "string" ||
                !slot.slotNumber.trim() ||
                slot.slotNumber.trim().length > 100 ||
                typeof slot.type !== "string" ||
                !slot.type.trim() ||
                typeof slot.zone !== "string" ||
                !slot.zone.trim() ||
                !Number.isFinite(slot.price) ||
                slot.price < 0 ||
                !Number.isFinite(slot.x) ||
                !Number.isFinite(slot.y) ||
                !Number.isFinite(slot.width) ||
                !Number.isFinite(slot.height) ||
                slot.width <= 0 ||
                slot.height <= 0 ||
                slot.x < 0 ||
                slot.y < 0 ||
                slot.x + slot.width > parkingArea.width ||
                slot.y + slot.height > parkingArea.height ||
                !Number.isFinite(slot.rotation ?? 0) ||
                typeof slot.roadNodeId !== "string" ||
                !nodeMap.has(slot.roadNodeId)
            ) {
                return res.status(400).json({
                    message: "Invalid slot details or road-node connection."
                });
            }

            const slotNumber = slot.slotNumber.trim();

            if (slotNumbers.has(slotNumber)) {
                return res.status(409).json({
                    message: `Duplicate slot number in uploaded JSON: ${slotNumber}`
                });
            }

            slotNumbers.add(slotNumber);

            slotDocuments.push({
                slotNumber,
                type: slot.type.trim(),
                zone: slot.zone.trim(),
                price: slot.price,
                x: slot.x,
                y: slot.y,
                width: slot.width,
                height: slot.height,
                rotation: slot.rotation ?? 0,
                roadNodeId: slot.roadNodeId
            });
        }

        // 8. Import everything in one transaction.

        let importedCount = 0;

        await session.withTransaction(async () => {

            // Do not overwrite an existing layout.

            const existingLayout = await ParkingLayout.findOne({
                key: "main"
            }).session(session);

            if (existingLayout) {
                const error = new Error(
                    "A parking layout already exists. Replacing it will be supported separately."
                );

                error.statusCode = 409;
                throw error;
            }

            // Check for existing slot numbers.

            const existingSlots = await Slot.find({
                slotNumber: { $in: [...slotNumbers] }
            }).session(session);

            if (existingSlots.length > 0) {
                const duplicates = existingSlots.map(
                    slot => slot.slotNumber
                );

                const error = new Error(
                    `These slots already exist: ${duplicates.join(", ")}`
                );

                error.statusCode = 409;
                throw error;
            }

            // Insert all parking slots.

            await Slot.insertMany(slotDocuments, {
                session,
                ordered: true
            });

            // Save the complete parking layout.

            await ParkingLayout.create(
                [{
                    key: "main",
                    version: layout.version,
                    parkingArea: {
                        name: parkingArea.name.trim(),
                        width: parkingArea.width,
                        height: parkingArea.height
                    },
                    gates,
                    roads
                }],
                { session }
            );

            importedCount = slotDocuments.length;
        });

        return res.status(201).json({
            message: "Parking layout imported successfully.",
            parkingArea: parkingArea.name,
            importedSlots: importedCount,
            gates: gates.length,
            roadNodes: roads.nodes.length,
            roadConnections: roads.edges.length
        });

    } catch (error) {
        if (error.statusCode === 409) {
            return res.status(409).json({
                message: error.message
            });
        }

        if (error.code === 11000) {
            return res.status(409).json({
                message: "One or more parking slots already exist."
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: error.message
            });
        }

        console.error("Parking layout import error:", error);

        return res.status(500).json({
            message: "Could not import parking layout."
        });

    } finally {
        await session.endSession();
    }
});

// ======================================================
// POST: Add a single parking slot.
// ======================================================

router.post("/", ...adminOnly, async (req, res) => {
    try {
        const {
            slotNumber,
            type,
            zone,
            price,
            status
        } = req.body;

        if (
            typeof slotNumber !== "string" ||
            !slotNumber.trim() ||
            typeof type !== "string" ||
            !type.trim() ||
            typeof zone !== "string" ||
            !zone.trim() ||
            price === undefined ||
            price === null ||
            price === "" ||
            !Number.isFinite(Number(price)) ||
            Number(price) < 0
        ) {
            return res.status(400).json({
                message: "Valid slot details are required."
            });
        }

        if (
            status &&
            !["Available", "Occupied", "Maintenance"].includes(status)
        ) {
            return res.status(400).json({
                message: "Invalid slot status."
            });
        }

        const slot = await Slot.create({
            slotNumber: slotNumber.trim(),
            type: type.trim(),
            zone: zone.trim(),
            price: Number(price),
            ...(status ? { status } : {})
        });

        return res.status(201).json({
            message: "Parking slot added successfully.",
            slot
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "A slot with this number already exists."
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: error.message
            });
        }

        console.error("Add slot error:", error.message);

        return res.status(500).json({
            message: "Could not add parking slot."
        });
    }
});

// ======================================================
// PUT: Update a parking slot.
// ======================================================

router.put("/:slotNumber", ...adminOnly, async (req, res) => {
    try {
        const {
            type,
            zone,
            price,
            status
        } = req.body;

        if (
            typeof type !== "string" ||
            !type.trim() ||
            typeof zone !== "string" ||
            !zone.trim() ||
            price === undefined ||
            price === null ||
            price === "" ||
            !Number.isFinite(Number(price)) ||
            Number(price) < 0 ||
            !["Available", "Occupied", "Maintenance"].includes(status)
        ) {
            return res.status(400).json({
                message: "Valid slot details are required."
            });
        }

        const activeBooking = await Booking.findOne({
            slotId: req.params.slotNumber,
            status: {
                $in: ["reserved", "confirmed", "checked_in"]
            }
        });

        if (status === "Maintenance" && activeBooking) {
            return res.status(409).json({
                message: "This slot has an active booking and cannot be put under maintenance."
            });
        }

        if (
            status === "Available" &&
            activeBooking?.status === "checked_in" &&
            !activeBooking.checkedOutAt
        ) {
            return res.status(409).json({
                message: "This slot cannot be marked Available while a vehicle is checked in. Complete checkout first."
            });
        }

        const slot = await Slot.findOneAndUpdate(
            {
                slotNumber: req.params.slotNumber
            },
            {
                type: type.trim(),
                zone: zone.trim(),
                price: Number(price),
                status
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!slot) {
            return res.status(404).json({
                message: "Parking slot not found."
            });
        }

        return res.status(200).json({
            message: "Parking slot updated successfully.",
            slot
        });

    } catch (error) {
        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: error.message
            });
        }

        console.error("Update slot error:", error.message);

        return res.status(500).json({
            message: "Could not update parking slot."
        });
    }
});

// ======================================================
// DELETE: Delete a slot only if it has no active bookings.
// ======================================================

router.delete("/:slotNumber", ...adminOnly, async (req, res) => {
    try {
        const activeBooking = await Booking.findOne({
            slotId: req.params.slotNumber,
            status: {
                $in: ["reserved", "confirmed", "checked_in"]
            }
        });

        if (activeBooking) {
            return res.status(409).json({
                message: "This slot cannot be deleted because it has an active booking."
            });
        }

        const slot = await Slot.findOneAndDelete({
            slotNumber: req.params.slotNumber
        });

        if (!slot) {
            return res.status(404).json({
                message: "Parking slot not found."
            });
        }

        return res.status(200).json({
            message: "Parking slot deleted successfully."
        });

    } catch (error) {
        console.error("Delete slot error:", error.message);

        return res.status(500).json({
            message: "Could not delete parking slot."
        });
    }
});

module.exports = router;
