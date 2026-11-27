
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");

// Load project-root settings first, then fill missing values from backend/.env.
dotenv.config({ path: path.join(__dirname, "../.env") });
dotenv.config({ path: path.join(__dirname, ".env") });

// Import API routes
const authRoutes = require("./routes/auth");
const bookingRoutes = require("./routes/bookings");
const testRoutes = require("./routes/test");
const uploadRoutes = require("./routes/uploads");
const slotRoutes = require("./routes/slots");

const app = express();
const PORT = process.env.PORT || 5000;

// -------------------- MIDDLEWARE --------------------

app.use(cors());
app.use(express.json());

// -------------------- FRONTEND --------------------

// Serve frontend files
const frontendPath = path.join(__dirname, "../frontend");

app.use(express.static(frontendPath));

// -------------------- API ROUTES --------------------

app.use("/api/auth", authRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/test", testRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/slots", slotRoutes);

// -------------------- HOME ROUTE --------------------

app.get("/", (req, res) => {
    res.sendFile(path.join(frontendPath, "index.html"));
});

// -------------------- DATABASE + SERVER --------------------

mongoose
    .connect(process.env.MONGO_URI)
    .then(() => {
        console.log("MongoDB connected successfully!");

        app.listen(PORT, () => {
            console.log(`Slotify server is running on http://localhost:${PORT}`);
        });
    })
    .catch((error) => {
        console.error("MongoDB connection failed:", error.message);
    });
