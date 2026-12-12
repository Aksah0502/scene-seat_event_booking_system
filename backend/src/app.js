const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const eventRequestRoutes = require("./routes/eventRequestRoutes");

const adminEventRequestRoutes = require("./routes/adminEventRequestRoutes");

const authRoutes = require("./routes/authRoutes");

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

// Request body parsing
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

// Health check
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Seat & Scene backend is running"
    });
});

// Authentication routes
app.use("/api/auth", authRoutes);

// Public event request route
app.use("/api/event-requests", eventRequestRoutes);

// Admin event request routes
app.use("/api/admin/event-requests", adminEventRequestRoutes);

// 404 handler
app.use(notFound);

// Global error handler
app.use(errorHandler);

module.exports = app;