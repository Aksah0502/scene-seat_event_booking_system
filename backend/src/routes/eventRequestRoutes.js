const express = require("express");
const { rateLimit } = require("express-rate-limit");
const protect = require("../middleware/authMiddleware");
const { uploadEventRequestFiles, uploadOrganizerResponseFiles } = require("../middleware/eventRequestUpload");

const {
    submitEventRequest,
    getMyEventRequests,
    respondToEventRequest
} = require("../controllers/eventRequestController");
const { downloadRequestFile } = require("../controllers/adminEventRequestController");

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
router.get("/mine", protect, getMyEventRequests);
router.get("/:id/files/:fileId", protect, downloadRequestFile);
router.post("/:id/respond", protect, requestLimiter, uploadOrganizerResponseFiles, respondToEventRequest);

router.post(
    "/",
    protect,
    requestLimiter,
    uploadEventRequestFiles,
    submitEventRequest
);

module.exports = router;
