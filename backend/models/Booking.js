
const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },

        // References the slot using its unique slot number.
        slotId: {
            type: String,
            trim: true,
            minlength: 1,
            maxlength: 100,
            required: true
        },

        bookingDate: {
            type: String,
            required: true,
            match: /^\d{4}-\d{2}-\d{2}$/
        },

        startTime: {
            type: String,
            required: true,
            match: /^(?:[01]\d|2[0-3]):[0-5]\d$/
        },

        endTime: {
            type: String,
            required: true,
            match: /^(?:[01]\d|2[0-3]):[0-5]\d$/
        },

        // Calculated by the backend.
        durationMinutes: {
            type: Number,
            min: 1
        },

        // Vehicle information.
        vehicleRegistration: {
            type: String,
            trim: true,
            uppercase: true,
            maxlength: 20
        },

        vehicleType: {
            type: String,
            trim: true
        },

        // Price snapshot at the time of booking.
        pricePerHour: {
            type: Number,
            min: 0
        },

        totalPrice: {
            type: Number,
            min: 0
        },

        status: {
            type: String,
            enum: [
                "reserved",
                "confirmed",
                "checked_in",
                "cancelled",
                "completed",
                "no_show"
            ],
            default: "confirmed"
        },

        checkedInAt: {
            type: Date,
            default: null
        },

        checkedOutAt: {
            type: Date,
            default: null
        },

        cancelledAt: {
            type: Date,
            default: null
        },

        cancellationReason: {
            type: String,
            trim: true,
            maxlength: 300,
            default: null
        },

        noShowAt: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

// Efficiently find bookings for a particular slot and date.
bookingSchema.index({
    slotId: 1,
    bookingDate: 1,
    status: 1,
    startTime: 1,
    endTime: 1
});

// Retain protection against identical active reservations.
// Overlapping reservations will additionally be prevented
// by the booking transaction and availability checks.
bookingSchema.index(
    {
        slotId: 1,
        bookingDate: 1,
        startTime: 1,
        endTime: 1
    },
    {
        unique: true,
        partialFilterExpression: {
            status: { $in: ["reserved", "confirmed"] }
        }
    }
);

module.exports = mongoose.model("Booking", bookingSchema);
