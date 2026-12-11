const express = require("express");
const { body, validationResult } = require("express-validator");
const { rateLimit } = require("express-rate-limit");

const {
    registerUser,
    loginUser
} = require("../controllers/authController");

const router = express.Router();

// Limit repeated authentication attempts
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many authentication attempts. Try again later."
    }
});

// Handle validation errors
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


// REGISTER
router.post(
    "/register",
    authLimiter,
    [
        body("fullName")
            .trim()
            .isLength({ min: 2, max: 80 }),

        body("email")
            .trim()
            .isEmail()
            .normalizeEmail(),

        body("password")
            .isLength({ min: 8 }),

        body("phone")
            .optional({ values: "falsy" })
            .matches(/^[+]?[0-9\s().-]{7,20}$/)
    ],
    validateRequest,
    registerUser
);


// LOGIN
router.post(
    "/login",
    authLimiter,
    [
        body("email").trim().isEmail(),
        body("password").isString().notEmpty()
    ],
    validateRequest,
    loginUser
);

module.exports = router;