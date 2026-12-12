require("dotenv").config({ quiet: true });

const mongoose = require("mongoose");
const os = require("os");

const baseUri = process.env.MONGO_URI;

if (!baseUri) {
    throw new Error("MONGO_URI is not configured in .env");
}

const testDbUrl = new URL(baseUri);
testDbUrl.pathname = "/seat_scene_test";

const TEST_DB_URI = testDbUrl.toString();

beforeAll(async () => {
    await mongoose.connect(TEST_DB_URI, {
        serverSelectionTimeoutMS: 10000,
        runtimeAdapters: {
            os
        }
    });
}, 15000);

afterAll(async () => {
    if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
    }
}, 15000);