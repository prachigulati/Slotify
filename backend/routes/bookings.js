
const express = require("express");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const QRCode = require("qrcode");

const Booking = require("../models/Booking");
const Slot = require("../models/Slot");

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const router = express.Router();

const activeStatuses = { $in: ["reserved", "confirmed"] };

const qrSecret = () => process.env.JWT_SECRET;

// -------------------- QR CODE HELPERS --------------------

const createQrToken = (booking) =>
    jwt.sign(
        {
            bookingId: booking._id.toString(),
            purpose: "slotify-parking-check-in"
        },
        qrSecret(),
        { expiresIn: "7d" }
    );

const getBookingFromQrToken = async (qrToken) => {
    const decoded = jwt.verify(qrToken, qrSecret());

    if (decoded.purpose !== "slotify-parking-check-in") {
        throw new Error("Invalid QR purpose.");
    }

    return Booking.findById(decoded.bookingId);
};

// -------------------- VALIDATION HELPERS --------------------

const isValidTime = (value) =>
    typeof value === "string" &&
    /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);

const isTimeRangeValid = (startTime, endTime) => {
    if (!isValidTime(startTime) || !isValidTime(endTime)) {
        return false;
    }

    return startTime < endTime;
};

const isValidDate = (value) => {
    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
    );
};

// ========================================================
// CREATE A BOOKING
// POST /api/bookings
// ========================================================

router.post("/", authMiddleware, async (req, res) => {
    try {
        const { slotId, bookingDate, startTime, endTime } = req.body;

        if (
            typeof slotId !== "string" ||
            !slotId.trim() ||
            !isValidDate(bookingDate) ||
            !isTimeRangeValid(startTime, endTime)
        ) {
            return res.status(400).json({
                message: "A valid slot, date and time range are required."
            });
        }

        const existingBooking = await Booking.findOne({
            slotId: slotId.trim(),
            bookingDate,
            status: activeStatuses,
            startTime: { $lt: endTime },
            endTime: { $gt: startTime }
        });

        if (existingBooking) {
            return res.status(409).json({
                message: "This parking slot is already booked for that time."
            });
        }

        const booking = await Booking.create({
            userId: req.user.userId,
            slotId: slotId.trim(),
            bookingDate,
            startTime,
            endTime
        });

        return res.status(201).json({
            message: "Booking created successfully.",
            booking
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "This slot was just booked by another user."
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: "The booking details are invalid."
            });
        }

        console.error("Booking creation error:", error.message);

        return res.status(500).json({
            message: "Could not create booking."
        });
    }
});

// ========================================================
// ADMIN: GET ALL BOOKINGS
// GET /api/bookings/admin/all
// ========================================================

router.get(
    "/admin/all",
    authMiddleware,
    roleMiddleware("admin"),
    async (req, res) => {
        try {
            const bookings = await Booking.find()
                .populate("userId", "name email")
                .sort({ createdAt: -1 })
                .lean();

            return res.status(200).json({
                message: "All bookings fetched successfully.",
                bookings
            });

        } catch (error) {
            console.error("Admin booking lookup error:", error.message);

            return res.status(500).json({
                message: "Could not load all bookings."
            });
        }
    }
);

// ========================================================
// GET LOGGED-IN USER'S BOOKINGS
// GET /api/bookings/mine
// ========================================================

router.get("/mine", authMiddleware, async (req, res) => {
    try {
        const bookings = await Booking.find({
            userId: req.user.userId
        })
            .sort({ bookingDate: 1, startTime: 1 })
            .lean();

        return res.status(200).json({ bookings });

    } catch (error) {
        console.error("Booking lookup error:", error.message);

        return res.status(500).json({
            message: "Could not load your bookings."
        });
    }
});

// ========================================================
// ADMIN: VERIFY SCANNED QR CODE
// POST /api/bookings/verify-qr
// ========================================================

router.post(
    "/verify-qr",
    authMiddleware,
    roleMiddleware("admin"),
    async (req, res) => {
        try {
            const { qrToken } = req.body;

            if (!qrToken || typeof qrToken !== "string") {
                return res.status(400).json({
                    message: "A QR token is required."
                });
            }

            if (!process.env.JWT_SECRET) {
                return res.status(500).json({
                    message: "QR authentication is not configured."
                });
            }

            const booking = await getBookingFromQrToken(qrToken);

            if (!booking) {
                return res.status(404).json({
                    message: "Booking not found."
                });
            }

            return res.status(200).json({
                message: "QR code verified successfully.",
                booking
            });

        } catch (error) {
            if (
                error.name === "TokenExpiredError" ||
                error.name === "JsonWebTokenError"
            ) {
                return res.status(400).json({
                    message: "The QR code is invalid or expired."
                });
            }

            console.error("QR verification error:", error.message);

            return res.status(500).json({
                message: "Could not verify the QR code."
            });
        }
    }
);

// ========================================================
// GENERATE BOOKING QR CODE
// GET /api/bookings/:bookingId/qr
// ========================================================

router.get("/:bookingId/qr", authMiddleware, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.bookingId)) {
            return res.status(400).json({
                message: "Invalid booking ID."
            });
        }

        const booking = await Booking.findOne({
            _id: req.params.bookingId,
            userId: req.user.userId,
            status: {
                $in: ["reserved", "confirmed", "checked_in"]
            }
        });

        if (!booking) {
            return res.status(404).json({
                message: "Active booking not found."
            });
        }

        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                message: "QR authentication is not configured."
            });
        }

        const qrToken = createQrToken(booking);

        const qrCode = await QRCode.toDataURL(qrToken, {
            errorCorrectionLevel: "M",
            margin: 2,
            width: 280
        });

        return res.status(200).json({
            qrToken,
            qrCode
        });

    } catch (error) {
        console.error("QR generation error:", error.message);

        return res.status(500).json({
            message: "Could not generate the booking QR code."
        });
    }
});

// ========================================================
// ADMIN: CHECK IN VEHICLE
// POST /api/bookings/check-in
// ========================================================

router.post(
    "/check-in",
    authMiddleware,
    roleMiddleware("admin"),
    async (req, res) => {
        let session;

        try {
            if (
                !req.body.qrToken ||
                typeof req.body.qrToken !== "string"
            ) {
                return res.status(400).json({
                    message: "A QR token is required."
                });
            }

            if (!process.env.JWT_SECRET) {
                return res.status(500).json({
                    message: "QR authentication is not configured."
                });
            }

            const qrBooking = await getBookingFromQrToken(
                req.body.qrToken
            );

            if (!qrBooking) {
                return res.status(404).json({
                    message: "Booking not found."
                });
            }

            session = await mongoose.startSession();

            let updatedBooking;

            await session.withTransaction(async () => {
                const booking = await Booking.findById(
                    qrBooking._id
                ).session(session);

                if (!booking) {
                    throw new Error("BOOKING_NOT_FOUND");
                }

                if (
                    !["confirmed", "reserved"].includes(booking.status)
                ) {
                    throw new Error("INVALID_BOOKING_STATUS");
                }

                const slot = await Slot.findOneAndUpdate(
                    {
                        slotNumber: booking.slotId,
                        isActive: { $ne: false },
                        status: "Available"
                    },
                    {
                        $set: { status: "Occupied" }
                    },
                    {
                        new: true,
                        session
                    }
                );

                if (!slot) {
                    throw new Error("SLOT_NOT_AVAILABLE");
                }

                booking.status = "checked_in";
                booking.checkedInAt = new Date();

                await booking.save({ session });

                updatedBooking = booking;
            });

            return res.status(200).json({
                message: "Vehicle checked in successfully.",
                booking: updatedBooking
            });

        } catch (error) {
            if (
                error.name === "TokenExpiredError" ||
                error.name === "JsonWebTokenError"
            ) {
                return res.status(400).json({
                    message: "The QR code is invalid or expired."
                });
            }

            const errors = {
                BOOKING_NOT_FOUND: [
                    404,
                    "Booking not found."
                ],
                INVALID_BOOKING_STATUS: [
                    409,
                    "This booking cannot be checked in again."
                ],
                SLOT_NOT_AVAILABLE: [
                    409,
                    "The parking slot is inactive, occupied or under maintenance."
                ]
            };

            if (errors[error.message]) {
                const [status, message] = errors[error.message];

                return res.status(status).json({ message });
            }

            console.error("Check-in error:", error.message);

            return res.status(500).json({
                message: "Could not check in the vehicle."
            });

        } finally {
            if (session) {
                await session.endSession();
            }
        }
    }
);

// ========================================================
// ADMIN: CHECK OUT VEHICLE
// POST /api/bookings/check-out
// ========================================================

router.post(
    "/check-out",
    authMiddleware,
    roleMiddleware("admin"),
    async (req, res) => {
        let session;

        try {
            if (
                !req.body.qrToken ||
                typeof req.body.qrToken !== "string"
            ) {
                return res.status(400).json({
                    message: "A QR token is required."
                });
            }

            if (!process.env.JWT_SECRET) {
                return res.status(500).json({
                    message: "QR authentication is not configured."
                });
            }

            const qrBooking = await getBookingFromQrToken(
                req.body.qrToken
            );

            if (!qrBooking) {
                return res.status(404).json({
                    message: "Booking not found."
                });
            }

            session = await mongoose.startSession();

            let updatedBooking;

            await session.withTransaction(async () => {
                const booking = await Booking.findById(
                    qrBooking._id
                ).session(session);

                if (!booking) {
                    throw new Error("BOOKING_NOT_FOUND");
                }

                if (booking.status !== "checked_in") {
                    throw new Error("NOT_CHECKED_IN");
                }

                const slot = await Slot.findOneAndUpdate(
                    {
                        slotNumber: booking.slotId,
                        status: "Occupied",
                        isActive: { $ne: false }
                    },
                    {
                        $set: { status: "Available" }
                    },
                    {
                        new: true,
                        session
                    }
                );

                if (!slot) {
                    throw new Error("SLOT_UPDATE_FAILED");
                }

                booking.status = "completed";
                booking.checkedOutAt = new Date();

                await booking.save({ session });

                updatedBooking = booking;
            });

            return res.status(200).json({
                message: "Vehicle checked out successfully.",
                booking: updatedBooking
            });

        } catch (error) {
            if (
                error.name === "TokenExpiredError" ||
                error.name === "JsonWebTokenError"
            ) {
                return res.status(400).json({
                    message: "The QR code is invalid or expired."
                });
            }

            const errors = {
                BOOKING_NOT_FOUND: [
                    404,
                    "Booking not found."
                ],
                NOT_CHECKED_IN: [
                    409,
                    "This vehicle has not been checked in or has already checked out."
                ],
                SLOT_UPDATE_FAILED: [
                    409,
                    "Could not release the parking slot. Please check its status."
                ]
            };

            if (errors[error.message]) {
                const [status, message] = errors[error.message];

                return res.status(status).json({ message });
            }

            console.error("Check-out error:", error.message);

            return res.status(500).json({
                message: "Could not check out the vehicle."
            });

        } finally {
            if (session) {
                await session.endSession();
            }
        }
    }
);

// ========================================================
// CANCEL A USER'S BOOKING
// PATCH /api/bookings/:bookingId/cancel
// ========================================================

router.patch(
    "/:bookingId/cancel",
    authMiddleware,
    async (req, res) => {
        try {
            if (!mongoose.isValidObjectId(req.params.bookingId)) {
                return res.status(400).json({
                    message: "Invalid booking ID."
                });
            }

            const booking = await Booking.findOneAndUpdate(
                {
                    _id: req.params.bookingId,
                    userId: req.user.userId,
                    status: activeStatuses
                },
                {
                    $set: {
                        status: "cancelled",
                        cancelledAt: new Date()
                    }
                },
                {
                    new: true,
                    runValidators: true
                }
            );

            if (!booking) {
                return res.status(404).json({
                    message: "Active booking not found."
                });
            }

            return res.status(200).json({
                message: "Booking cancelled successfully.",
                booking
            });

        } catch (error) {
            console.error("Booking cancellation error:", error.message);

            return res.status(500).json({
                message: "Could not cancel booking."
            });
        }
    }
);

module.exports = router;
