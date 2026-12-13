const express = require("express");
const { body, validationResult } = require("express-validator");
const { rateLimit } = require("express-rate-limit");
const protect = require("../middleware/authMiddleware");

const {
    submitEventRequest
} = require("../controllers/eventRequestController");

const router = express.Router();

// Public submission rate limiter
const requestLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false
});

// Validation middleware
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

// PUBLIC: Submit event request
router.post(
    "/",
    protect,
    requestLimiter,
    [
        body("agencyName")
            .optional({ values: "falsy" })
            .trim()
            .isLength({ max: 150 }),

        body("contactName")
            .trim()
            .isLength({ min: 2, max: 100 }),

        body("email")
            .trim()
            .isEmail()
            .normalizeEmail(),

        body("phone")
            .trim()
            .matches(/^[+]?[0-9\s().-]{7,20}$/),

        body("proposedEventName")
            .trim()
            .isLength({ min: 2, max: 150 }),

        body("venue")
            .trim()
            .isLength({ min: 2, max: 200 }),

        body("expectedCapacity")
            .isInt({ min: 1 }),

        body("message")
            .trim()
            .isLength({ min: 10, max: 2000 })
    ],
    validateRequest,
    submitEventRequest
);

module.exports = router;