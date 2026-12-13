
const express = require("express");

const { body, validationResult } = require("express-validator");

const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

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

const router = express.Router();


// ======================================
// VALIDATION MIDDLEWARE
// ======================================

const validateRequest = (req, res, next) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(400).json({
            success: false,
            message: "Validation failed.",
            errors: errors.array()
        });
    }

    next();
};


// ======================================
// PUBLIC: EVENT DISCOVERY
// No JWT required.
// ======================================

// Search must come before /:id.
router.get("/search", searchEvents);

router.get("/", getUpcomingEvents);

router.get("/:id", getEventById);


// ======================================
// ADMIN: CREATE EVENT
// Requires an approved event request.
// ======================================

router.post(
    "/",
    protect,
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
    validateRequest,
    (req, res, next) => {
        req.params.id = req.body.eventRequestId;
        return createEventFromRequest(req, res, next);
    }
);


// ======================================
// CUSTOMER: BOOK TICKETS
// ======================================

router.post(
    "/:id/book",
    protect,
    authorizeRoles("customer"),
    [
        body("ticketCategoryId")
            .isMongoId(),

        body("tickets")
            .isInt({ min: 1 })
            .toInt()
    ],
    validateRequest,
    bookEvent
);


// ======================================
// ADMIN: UPDATE EVENT
// ======================================

router.put(
    "/:id",
    protect,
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
            .isIn(["scheduled", "published", "cancelled", "completed"]),

        body("publishAt")
            .optional({ values: "null" })
            .isISO8601(),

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
            .isInt({ min: 1 }),

        body("ticketCategories.*.maxPerBooking")
            .optional({ values: "null" })
            .isInt({ min: 1 }),

        body("ticketCategories.*.saleStartsAt")
            .optional({ values: "null" })
            .isISO8601(),

        body("ticketCategories.*.saleEndsAt")
            .optional({ values: "null" })
            .isISO8601()
    ],
    validateRequest,
    updateEvent
);


// ======================================
// ADMIN: DELETE EVENT
// ======================================

router.delete(
    "/:id",
    protect,
    authorizeRoles("admin"),
    deleteEvent
);


// ======================================
// ADMIN: ADD CATEGORY-WISE SEATS
// ======================================

router.post(
    "/:id/add-seats",
    protect,
    authorizeRoles("admin"),
    [
        body("ticketCategoryId")
            .isMongoId(),

        body("seats")
            .isInt({ min: 1 })
            .toInt()
    ],
    validateRequest,
    addSeatsToCategory
);

module.exports = router;
