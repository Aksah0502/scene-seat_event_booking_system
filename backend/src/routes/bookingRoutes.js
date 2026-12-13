const express = require("express");

const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const {
    getMyBookings,
    cancelBooking
} = require("../controllers/bookingManagementController");

const router = express.Router();

// Only authenticated customers can access these endpoints.
router.use(protect, authorizeRoles("customer"));

// View logged-in customer's bookings.
router.get("/me", getMyBookings);

// Cancel an individual booking.
router.post("/:id/cancel", cancelBooking);

module.exports = router;