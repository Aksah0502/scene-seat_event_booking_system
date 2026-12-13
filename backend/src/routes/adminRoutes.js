const express = require("express");
const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const { getDashboard, getAdminEvents, getEventReport, cancelEvent } = require("../controllers/adminController");

const router = express.Router();
router.use(protect, authorizeRoles("admin"));
router.get("/dashboard", getDashboard);
router.get("/events", getAdminEvents);
router.get("/reports/events", getEventReport);
router.patch("/events/:id/cancel", cancelEvent);
module.exports = router;
