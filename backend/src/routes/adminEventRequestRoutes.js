const express = require("express");

const {
    getAllEventRequests,
    getEventRequestById
} = require("../controllers/eventRequestController");

const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.use(protect, authorizeRoles("admin"));

router.get("/", getAllEventRequests);

router.get("/:id", getEventRequestById);

module.exports = router;