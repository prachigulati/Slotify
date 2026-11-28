
const mongoose = require("mongoose");

const slotSchema = new mongoose.Schema(
    {
        slotNumber: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            minlength: 1,
            maxlength: 100
        },

        type: {
            type: String,
            required: true,
            trim: true
        },

        zone: {
            type: String,
            required: true,
            trim: true
        },

        price: {
            type: Number,
            required: true,
            min: 0
        },

        // Physical or administrative condition of the slot.
        status: {
            type: String,
            enum: ["Available", "Occupied", "Maintenance"],
            default: "Available"
        },

        // Allows admins to disable a slot without deleting it.
        isActive: {
            type: Boolean,
            default: true
        },

        // Used to coordinate concurrent booking attempts.
        bookingVersion: {
            type: Number,
            default: 0
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Slot", slotSchema);
