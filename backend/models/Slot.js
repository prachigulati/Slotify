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
        status: {
            type: String,
            enum: ["Available", "Occupied", "Maintenance"],
            default: "Available"
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Slot", slotSchema);
