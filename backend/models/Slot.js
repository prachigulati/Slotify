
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

        // Physical position on the parking map.
        x: {
            type: Number,
            min: 0
        },

        y: {
            type: Number,
            min: 0
        },

        width: {
            type: Number,
            min: 1
        },

        height: {
            type: Number,
            min: 1
        },

        rotation: {
            type: Number,
            default: 0
        },

        // Road-network node connected to this parking slot.
        roadNodeId: {
            type: String,
            trim: true
        },

        status: {
            type: String,
            enum: ["Available", "Occupied", "Maintenance"],
            default: "Available"
        },

        isActive: {
            type: Boolean,
            default: true
        },

        bookingVersion: {
            type: Number,
            default: 0
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Slot", slotSchema);
