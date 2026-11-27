
const express = require("express");
const Slot = require("../models/Slot");
const Booking = require("../models/Booking");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const router = express.Router();

// GET: View all parking slots
// Both normal users and admins can view slots.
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

// All operations below this point require admin access.
const adminOnly = [authMiddleware, roleMiddleware("admin")];

// POST: Add a new parking slot
router.post("/", ...adminOnly, async (req, res) => {
    try {
        const { slotNumber, type, zone, price, status } = req.body;

        if (
            !slotNumber?.trim() ||
            !type?.trim() ||
            !zone?.trim() ||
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

        const slot = await Slot.create({
            slotNumber,
            type,
            zone,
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

// PUT: Update a parking slot
router.put("/:slotNumber", ...adminOnly, async (req, res) => {
    try {
        const { type, zone, price, status } = req.body;

        if (
            !type?.trim() ||
            !zone?.trim() ||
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

        // Prevent maintenance when an active booking exists.
        if (status === "Maintenance") {
            const activeBooking = await Booking.findOne({
                slotId: req.params.slotNumber,
                status: {
                    $in: ["reserved", "confirmed", "checked_in"]
                }
            });

            if (activeBooking) {
                return res.status(409).json({
                    message: "This slot has an active booking and cannot be put under maintenance."
                });
            }
        }

        const slot = await Slot.findOneAndUpdate(
            { slotNumber: req.params.slotNumber },
            {
                type,
                zone,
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
        console.error("Update slot error:", error.message);

        return res.status(500).json({
            message: "Could not update parking slot."
        });
    }
});

// DELETE: Delete a slot only if it has no active bookings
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
