const express = require("express");

const { body, validationResult } = require("express-validator");

const {
    getAllEventRequests,
    getEventRequestById
} = require("../controllers/eventRequestController");

const {
    approveEventRequest,
    rejectEventRequest,
    requestEventChanges,
    approveAndCreateEvent,
    createEventFromRequest,
    downloadRequestFile
} = require("../controllers/adminEventRequestController");

const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.use(protect, authorizeRoles("admin"));


// Validation error handler
const validate = (req, res, next) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(400).json({
            success: false,
            errors: errors.array()
        });
    }

    next();
};


// Existing query APIs
router.get("/:id/files/:fileId", downloadRequestFile);
router.get("/", getAllEventRequests);
router.get("/:id", getEventRequestById);


// Approve event request
router.patch(
    "/:id/approve",
    body("adminNotes")
        .optional()
        .isString()
        .trim()
        .isLength({ max: 1000 }),
    validate,
    approveEventRequest
);

router.patch(
    "/:id/request-changes",
    body("message").isString().trim().isLength({ min: 2, max: 2000 }),
    body("requestedDocuments").optional().isArray({ max: 10 }),
    body("requestedDocuments.*").optional().isString().trim().isLength({ min: 1, max: 160 }),
    validate,
    requestEventChanges
);

router.post(
    "/:id/approve-and-create",
    body("publishAt").optional({ values: "falsy" }).isISO8601(),
    body("adminNotes").optional().isString().trim().isLength({ max: 1000 }),
    validate,
    approveAndCreateEvent
);


// Reject event request
router.patch(
    "/:id/reject",
    body("adminNotes")
        .optional()
        .isString()
        .trim()
        .isLength({ max: 1000 }),
    validate,
    rejectEventRequest
);


// Create actual event from approved request
router.post(
    "/:id/create-event",

    [
        body("eventCode")
            .trim()
            .notEmpty()
            .isLength({ max: 50 }),

        body("name")
            .optional()
            .isString()
            .trim()
            .isLength({ min: 2, max: 150 }),

        body("description")
            .optional()
            .isString()
            .isLength({ max: 5000 }),

        body("posterUrl")
            .optional({ values: "null" })
            .isURL({
                protocols: ["http", "https"],
                require_protocol: true
            }),

        body("category")
            .trim()
            .notEmpty(),

        body("venue")
            .optional()
            .isString()
            .trim()
            .notEmpty(),

        body("startsAt")
            .isISO8601()
            .toDate(),

        body("endsAt")
            .optional()
            .isISO8601()
            .toDate(),

        body("ticketCategories")
            .isArray({ min: 1 }),

        body("ticketCategories.*.name")
            .trim()
            .notEmpty()
            .isLength({ max: 50 }),

        body("ticketCategories.*.price")
            .isFloat({ min: 0 }),

        body("ticketCategories.*.totalSeats")
            .isInt({ min: 1 })
    ],

    validate,
    createEventFromRequest
);

module.exports = router;
