require("dotenv").config();

const mongoose = require("mongoose");
const User = require("../src/models/User");

const seedAdmin = async () => {
    try {
        if (
            !process.env.ADMIN_EMAIL ||
            !process.env.ADMIN_PASSWORD ||
            !process.env.ADMIN_NAME
        ) {
            throw new Error("Admin environment variables are missing.");
        }

        await mongoose.connect(process.env.MONGO_URI);

        const email = process.env.ADMIN_EMAIL.trim().toLowerCase();

        const existingAdmin = await User.findOne({ email });

        if (existingAdmin) {
            console.log("Admin account already exists.");
            return;
        }

        const admin = await User.create({
            fullName: process.env.ADMIN_NAME,
            email,
            password: process.env.ADMIN_PASSWORD,
            role: "admin"
        });

        console.log("Administrator created successfully.");
        console.log("Admin ID:", admin._id);

    } catch (error) {
        console.error("Admin creation failed:", error.message);
        process.exitCode = 1;

    } finally {
        await mongoose.disconnect();
    }
};

seedAdmin();