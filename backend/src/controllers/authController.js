const User = require("../models/User");
const generateToken = require("../utils/generateToken");

// REGISTER CUSTOMER
const registerUser = async (req, res, next) => {
    try {
        const { fullName, email, phone, password } = req.body;

        // Check required fields
        if (!fullName || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Name, email and password are required."
            });
        }

        // Check duplicate email
        const existingUser = await User.findOne({
            email: email.trim().toLowerCase()
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists."
            });
        }

        // Always register as customer
        const user = await User.create({
            fullName,
            email,
            phone,
            password,
            role: "customer"
        });

        res.status(201).json({
            success: true,
            message: "Registration successful.",
            data: {
                user: user,
                token: generateToken(user)
            }
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists."
            });
        }

        next(error);
    }
};


// LOGIN USER
const loginUser = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required."
            });
        }

        // Password is excluded by default in User model
        const user = await User.findOne({
            email: email.trim().toLowerCase()
        }).select("+password");

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        // Compare entered password with stored hash
        const isMatch = await user.comparePassword(password);

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        res.status(200).json({
            success: true,
            message: "Login successful.",
            data: {
                user: user,
                token: generateToken(user)
            }
        });

    } catch (error) {
        next(error);
    }
};


module.exports = {
    registerUser,
    loginUser
};