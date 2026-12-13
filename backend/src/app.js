const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const path = require("path");

const authRoutes = require("./routes/authRoutes");
const eventRoutes = require("./routes/eventRoutes");
const eventRequestRoutes = require("./routes/eventRequestRoutes");
const adminEventRequestRoutes = require("./routes/adminEventRequestRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const adminRoutes = require("./routes/adminRoutes");

const {
    notFound,
    errorHandler
} = require("./middleware/errorMiddleware");

const app = express();

// Security headers
app.use(helmet());

// CORS configuration
app.use(
    cors({
        origin: process.env.CLIENT_URL || "http://localhost:5173"
    })
);

// IMPORTANT: Parse request bodies BEFORE mounting routes.
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use("/uploads/event-requests/media", helmet.crossOriginResourcePolicy({ policy: "cross-origin" }), express.static(path.join(__dirname, "../uploads/event-requests/media"), {
    dotfiles: "deny",
    index: false,
    maxAge: "1d"
}));

// Health check
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Seat & Scene backend is running"
    });
});

// Authentication
app.use("/api/auth", authRoutes);

// Customer booking management
app.use("/api/bookings", bookingRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/admin", adminRoutes);

// Event management
app.use("/api/events", eventRoutes);

// Authenticated organizer event requests
app.use("/api/event-requests", eventRequestRoutes);

// Admin event requests
app.use("/api/admin/event-requests", adminEventRequestRoutes);

// 404 handler
app.use(notFound);

// Global error handler
app.use(errorHandler);

module.exports = app;
