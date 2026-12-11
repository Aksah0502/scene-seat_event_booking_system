
const os = require("os");
require("dotenv").config({ quiet: true });

const mongoose = require("mongoose");
const request = require("supertest");

const app = require("../src/app");
const User = require("../src/models/User");

const TEST_DB_URI = process.env.MONGO_TEST_URI;

beforeAll(async () => {
    if (!TEST_DB_URI) {
        throw new Error("MONGO_TEST_URI is missing from .env");
    }

    await mongoose.connect(TEST_DB_URI, {
        serverSelectionTimeoutMS: 10000,
        
        runtimeAdapters: {
            os: os
        }
    });
}, 20000);

beforeEach(async () => {
    await User.deleteMany({});
});

afterAll(async () => {
    if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close();
    }
}, 10000);

describe("Authentication API", () => {

    test("Should register a new customer", async () => {
        const response = await request(app)
            .post("/api/auth/register")
            .send({
                fullName: "Test Customer",
                email: "customer@example.com",
                password: "Password123"
            });

        expect(response.statusCode).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.data.token).toBeDefined();
        expect(response.body.data.user.role).toBe("customer");
        expect(response.body.data.user.password).toBeUndefined();
    });

    test("Should reject duplicate email registration", async () => {
        await User.create({
            fullName: "Test Customer",
            email: "customer@example.com",
            password: "Password123"
        });

        const response = await request(app)
            .post("/api/auth/register")
            .send({
                fullName: "Another Customer",
                email: "customer@example.com",
                password: "Password123"
            });

        expect(response.statusCode).toBe(409);
    });

    test("Should reject invalid login credentials", async () => {
        const response = await request(app)
            .post("/api/auth/login")
            .send({
                email: "unknown@example.com",
                password: "WrongPassword123"
            });

        expect(response.statusCode).toBe(401);
    });

    test("Should login successfully with correct credentials", async () => {
        await User.create({
            fullName: "Test Customer",
            email: "customer@example.com",
            password: "Password123"
        });

        const response = await request(app)
            .post("/api/auth/login")
            .send({
                email: "customer@example.com",
                password: "Password123"
            });

        expect(response.statusCode).toBe(200);
        expect(response.body.data.token).toBeDefined();
    });

    test("Should not allow public registration as admin", async () => {
        const response = await request(app)
            .post("/api/auth/register")
            .send({
                fullName: "Fake Admin",
                email: "fakeadmin@example.com",
                password: "Password123",
                role: "admin"
            });

        expect(response.statusCode).toBe(201);
        expect(response.body.data.user.role).toBe("customer");
    });
});
