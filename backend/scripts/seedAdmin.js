
require("dotenv").config({ quiet: true });

const mongoose = require("mongoose");
const User = require("../src/models/User");

async function seedAdmin() {
    const {
        MONGO_URI,
        ADMIN_NAME,
        ADMIN_EMAIL,
        ADMIN_PASSWORD,
        NODE_ENV
    } = process.env;

    // Never allow this utility to reset production credentials.
    if (NODE_ENV === "production") {
        throw new Error(
            "Admin seeding/reset is disabled in production."
        );
    }

    if (!MONGO_URI) {
        throw new Error("MONGO_URI is missing from .env");
    }

    if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
        throw new Error(
            "ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD are required."
        );
    }

    const email = ADMIN_EMAIL.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new Error("ADMIN_EMAIL is invalid.");
    }

    if (ADMIN_PASSWORD.length < 12) {
        throw new Error(
            "ADMIN_PASSWORD must contain at least 12 characters."
        );
    }

    await mongoose.connect(MONGO_URI, {
        serverSelectionTimeoutMS: 10000
    });

    console.log("Connected to MongoDB.");

    const existingUser = await User.findOne({ email });

    let admin;
    let action;

    if (existingUser) {
        // Update the existing account.
        // save() triggers the User model's password hashing hook.
        admin = existingUser;

        admin.fullName = ADMIN_NAME.trim();
        admin.email = email;
        admin.password = ADMIN_PASSWORD;
        admin.role = "admin";

        action = "updated";
    } else {
        // Create a new administrator.
        admin = new User({
            fullName: ADMIN_NAME.trim(),
            email,
            password: ADMIN_PASSWORD,
            role: "admin"
        });

        action = "created";
    }

    await admin.save();

    // Verify using the existing User model method.
    const passwordVerified = await admin.comparePassword(
        ADMIN_PASSWORD
    );

    if (!passwordVerified) {
        throw new Error(
            "Admin password verification failed."
        );
    }

    console.log(`Admin account ${action} successfully.`);
    console.log(`Admin email: ${email}`);
    console.log("Password verification: successful.");
}

seedAdmin()
    .catch(error => {
        console.error("Admin seeding failed:", error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
        }
    });
