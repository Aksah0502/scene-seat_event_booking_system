const express = require("express");
const { rateLimit } = require("express-rate-limit");
const protect = require("../middleware/authMiddleware");
const { uploadEventRequestFiles } = require("../middleware/eventRequestUpload");

const {
    submitEventRequest
} = require("../controllers/eventRequestController");

const router = express.Router();

// Authenticated submissions are rate limited to prevent upload abuse.
const requestLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false
});

// Authenticated event request submission. The uploaded verification documents
// stay in private storage; only event media is served publicly.
router.post(
    "/",
    protect,
    requestLimiter,
    uploadEventRequestFiles,
    submitEventRequest
);

module.exports = router;
