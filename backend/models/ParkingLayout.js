
const mongoose = require("mongoose");

const parkingLayoutSchema = new mongoose.Schema(
    {
        key: {
            type: String,
            default: "main",
            unique: true
        },

        version: {
            type: Number,
            required: true
        },

        parkingArea: {
            name: {
                type: String,
                required: true
            },
            width: {
                type: Number,
                required: true
            },
            height: {
                type: Number,
                required: true
            }
        },

        gates: {
            type: mongoose.Schema.Types.Mixed,
            required: true
        },

        roads: {
            type: mongoose.Schema.Types.Mixed,
            required: true
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("ParkingLayout", parkingLayoutSchema);
