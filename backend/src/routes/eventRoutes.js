
const express = require("express");

const protect = require("../middleware/authMiddleware");

const { bookEvent } = require("../controllers/bookingController");

const {
    getUpcomingEvents,
    searchEvents,
    getEventById,
    updateEvent,
    deleteEvent,
    addSeatsToCategory

} = require("../controllers/eventController");

const {
    createEventFromRequest
} = require("../controllers/adminEventRequestController");

const { body, validationResult } = require("express-validator");
const authorizeRoles = require("../middleware/roleMiddleware");


const router = express.Router();

const validateUpdate = (req, res, next) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        console.error("PUT VALIDATION ERRORS:", errors.array());

        return res.status(400).json({
            success: false,
            message: "Validation failed.",
            errors: errors.array()
        });
    }

    next();
};

// All event browsing endpoints require authentication.
router.use(protect);

// Search must come before /:id.
router.get("/search", searchEvents);

router.get("/", getUpcomingEvents);

// ADMIN: Create an event from an approved event request
router.post(
    "/",
    authorizeRoles("admin"),
    [
        body("eventRequestId")
            .isMongoId(),

        body("eventCode")
            .isString()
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
            .isString()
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
            .optional({ values: "null" })
            .isISO8601()
            .toDate(),

        body("ticketCategories")
            .isArray({ min: 1 }),

        body("ticketCategories.*.name")
            .isString()
            .trim()
            .notEmpty()
            .isLength({ max: 50 }),

        body("ticketCategories.*.price")
            .isFloat({ min: 0 }),

        body("ticketCategories.*.totalSeats")
            .isInt({ min: 1 })
    ],
    validateUpdate,
    (req, res, next) => {
        // Reuse the existing transactional event-creation controller.
        req.params.id = req.body.eventRequestId;
        return createEventFromRequest(req, res, next);
    }
);

router.get("/:id", getEventById);

// ADMIN: Update event
router.put(
    "/:id",
    authorizeRoles("admin"),
    [
        body("eventCode")
            .optional()
            .isString()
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

        body("venue")
            .optional()
            .isString()
            .trim()
            .isLength({ min: 2, max: 200 }),

        body("category")
            .optional()
            .isString()
            .trim()
            .notEmpty(),

        body("startsAt")
            .optional()
            .isISO8601(),

        body("endsAt")
            .optional({ values: "null" })
            .isISO8601(),

        body("status")
            .optional()
            .isIn(["published", "cancelled", "completed"]),

        body("ticketCategories")
            .optional()
            .isArray({ min: 1 }),

        body("ticketCategories.*.name")
            .optional()
            .isString()
            .trim()
            .notEmpty()
            .isLength({ max: 50 }),

        body("ticketCategories.*.price")
            .optional()
            .isFloat({ min: 0 }),

        body("ticketCategories.*.totalSeats")
            .optional()
            .isInt({ min: 1 })
    ],
    validateUpdate,
    updateEvent
);


// ADMIN: Delete event
router.delete(
    "/:id",
    authorizeRoles("admin"),
    deleteEvent
);


// ADMIN: Add seats to a specific ticket category
router.post(
    "/:id/add-seats",
    authorizeRoles("admin"),
    [
        body("ticketCategoryId")
            .isMongoId(),

        body("seats")
            .isInt({ min: 1 })
            .toInt()
    ],
    validateUpdate,
    addSeatsToCategory
);

// CUSTOMER: Book tickets
router.post(
    "/:id/book",
    authorizeRoles("customer"),
    [
        body("ticketCategoryId")
            .isMongoId(),

        body("tickets")
            .isInt({ min: 1 })
            .toInt()
    ],
    validateUpdate,
    bookEvent
);

module.exports = router;
