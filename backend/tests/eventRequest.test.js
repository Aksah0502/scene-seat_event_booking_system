require("dotenv").config({ quiet: true });

const os = require("os");

const mongoose = require("mongoose");
const request = require("supertest");

const app = require("../src/app");

const User = require("../src/models/User");
const EventRequest = require("../src/models/EventRequest");

const generateToken = require("../src/utils/generateToken");

const baseUri = process.env.MONGO_URI;

if (!baseUri) {
    throw new Error("MONGO_URI is not configured in .env");
}

const testDbUrl = new URL(baseUri);
testDbUrl.pathname = "/seat_scene_test";

const TEST_DB_URI = testDbUrl.toString();

let adminToken;

const sampleRequest = {
    agencyName: "ABC Events",
    contactName: "Rahul Sharma",
    email: "rahul@abcevents.com",
    phone: "9876543210",
    proposedEventName: "Live Concert",
    venue: "JLN Stadium",
    expectedCapacity: 15000,
    message: "We want to organize a concert and sell tickets through Seat & Scene."
};

beforeAll(async () => {
    await mongoose.connect(TEST_DB_URI, {
        serverSelectionTimeoutMS: 5000,
        runtimeAdapters: {
            os: os
        }
    });
}, 10000);

afterAll(async () => {
    await mongoose.disconnect();
}, 10000);

beforeEach(async () => {
    await EventRequest.deleteMany({});
    await User.deleteMany({});

    const admin = await User.create({
        fullName: "Test Admin",
        email: "admin@test.com",
        password: "AdminPassword123",
        role: "admin"
    });

    adminToken = generateToken(admin);
});


describe("Event Request API", () => {

    test("Should accept a valid public event request", async () => {
        const response = await request(app)
            .post("/api/event-requests")
            .send(sampleRequest);

        expect(response.statusCode).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.data.status).toBe("pending");

        const savedRequest = await EventRequest.findOne({
            email: sampleRequest.email
        });

        expect(savedRequest).not.toBeNull();
        expect(savedRequest.status).toBe("pending");
    });


    test("Should reject an invalid event request", async () => {
        const response = await request(app)
            .post("/api/event-requests")
            .send({
                contactName: "A",
                email: "invalid-email",
                phone: "abc",
                proposedEventName: "Concert",
                venue: "JLN",
                expectedCapacity: -10,
                message: "Short"
            });

        expect(response.statusCode).toBe(400);
    });


    test("Should reject admin query without authentication", async () => {
        const response = await request(app)
            .get("/api/admin/event-requests");

        expect(response.statusCode).toBe(401);
    });


    test("Should allow admin to view event requests", async () => {
        await EventRequest.create(sampleRequest);

        const response = await request(app)
            .get("/api/admin/event-requests")
            .set("Authorization", `Bearer ${adminToken}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.data.requests.length).toBe(1);
        expect(response.body.data.requests[0].status).toBe("pending");
    });


    test("Should reject customer access to admin queries", async () => {
        const customer = await User.create({
            fullName: "Test Customer",
            email: "customer@test.com",
            password: "CustomerPassword123",
            role: "customer"
        });

        const customerToken = generateToken(customer);

        const response = await request(app)
            .get("/api/admin/event-requests")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(403);
    });


    test("Should return 404 for a nonexistent request", async () => {
        const fakeId = new mongoose.Types.ObjectId();

        const response = await request(app)
            .get(`/api/admin/event-requests/${fakeId}`)
            .set("Authorization", `Bearer ${adminToken}`);

        expect(response.statusCode).toBe(404);
    });

});