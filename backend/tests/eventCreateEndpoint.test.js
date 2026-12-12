
const request = require("supertest");

const app = require("../src/app");

const User = require("../src/models/User");
const Event = require("../src/models/Event");
const EventRequest = require("../src/models/EventRequest");

const generateToken = require("../src/utils/generateToken");

let adminToken;
let customerToken;
let requestId;

const futureDate = (hours) =>
    new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();

const sampleRequest = {
    agencyName: "ABC Events",
    contactName: "Rahul Sharma",
    email: "rahul@abcevents.com",
    phone: "9876543210",
    proposedEventName: "Live Concert",
    venue: "JLN Stadium",
    expectedCapacity: 15000,
    message: "We want to organize a concert."
};

const eventPayload = {
    eventCode: "SSC-DIRECT-001",
    eventRequestId: null,
    name: "Live Music Concert",
    description: "A live music concert.",
    category: "Concert",
    venue: "JLN Stadium",
    startsAt: futureDate(48),
    endsAt: futureDate(52),
    ticketCategories: [
        {
            name: "General",
            price: 499,
            totalSeats: 10000
        },
        {
            name: "Premium",
            price: 1499,
            totalSeats: 3000
        },
        {
            name: "VVIP",
            price: 2999,
            totalSeats: 2000
        }
    ]
};

beforeEach(async () => {
    await Event.deleteMany({});
    await EventRequest.deleteMany({});
    await User.deleteMany({});

    const admin = await User.create({
        fullName: "Test Admin",
        email: "admin-create@test.com",
        password: "AdminPassword123",
        role: "admin"
    });

    const customer = await User.create({
        fullName: "Test Customer",
        email: "customer-create@test.com",
        password: "CustomerPassword123",
        role: "customer"
    });

    adminToken = generateToken(admin);
    customerToken = generateToken(customer);

    const eventRequest = await EventRequest.create({
        ...sampleRequest
    });

    requestId = eventRequest._id;
});

describe("POST /api/events - Admin Event Creation", () => {

    test("Should create an event from an approved request", async () => {
        await EventRequest.findByIdAndUpdate(requestId, {
            status: "approved"
        });

        const response = await request(app)
            .post("/api/events")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ...eventPayload,
                eventRequestId: requestId.toString()
            });

        expect(response.statusCode).toBe(201);
        expect(response.body.success).toBe(true);

        const event = await Event.findOne({
            eventCode: "SSC-DIRECT-001"
        });

        expect(event).not.toBeNull();
        expect(event.ticketCategories.length).toBe(3);

        expect(event.ticketCategories[0].availableSeats).toBe(10000);
        expect(event.ticketCategories[1].availableSeats).toBe(3000);
        expect(event.ticketCategories[2].availableSeats).toBe(2000);

        const savedRequest = await EventRequest.findById(requestId);

        expect(savedRequest.createdEvent.toString())
            .toBe(event._id.toString());
    });


    test("Should reject event creation from a pending request", async () => {
        const response = await request(app)
            .post("/api/events")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ...eventPayload,
                eventRequestId: requestId.toString()
            });

        expect(response.statusCode).toBe(409);
        expect(await Event.countDocuments()).toBe(0);
    });


    test("Should reject event creation without authentication", async () => {
        const response = await request(app)
            .post("/api/events")
            .send({
                ...eventPayload,
                eventRequestId: requestId.toString()
            });

        expect(response.statusCode).toBe(401);
    });


    test("Should reject event creation by a customer", async () => {
        await EventRequest.findByIdAndUpdate(requestId, {
            status: "approved"
        });

        const response = await request(app)
            .post("/api/events")
            .set("Authorization", `Bearer ${customerToken}`)
            .send({
                ...eventPayload,
                eventRequestId: requestId.toString()
            });

        expect(response.statusCode).toBe(403);
    });


    test("Should reject an invalid event request ID", async () => {
        const response = await request(app)
            .post("/api/events")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ...eventPayload,
                eventRequestId: "invalid-id"
            });

        expect(response.statusCode).toBe(400);
    });


    test("Should prevent creating two events from the same request", async () => {
        await EventRequest.findByIdAndUpdate(requestId, {
            status: "approved"
        });

        const firstResponse = await request(app)
            .post("/api/events")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ...eventPayload,
                eventRequestId: requestId.toString()
            });

        expect(firstResponse.statusCode).toBe(201);

        const secondResponse = await request(app)
            .post("/api/events")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ...eventPayload,
                eventCode: "SSC-DIRECT-002",
                eventRequestId: requestId.toString()
            });

        expect(secondResponse.statusCode).toBe(409);
        expect(await Event.countDocuments()).toBe(1);
    });


    test("Should reject duplicate event codes", async () => {
        await EventRequest.findByIdAndUpdate(requestId, {
            status: "approved"
        });

        const firstResponse = await request(app)
            .post("/api/events")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ...eventPayload,
                eventRequestId: requestId.toString()
            });

        expect(firstResponse.statusCode).toBe(201);

        const secondRequest = await EventRequest.create({
            ...sampleRequest,
            email: "second@abcevents.com",
            status: "approved"
        });

        const secondResponse = await request(app)
            .post("/api/events")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ...eventPayload,
                eventRequestId: secondRequest._id.toString()
            });

        expect(secondResponse.statusCode).toBe(409);
        expect(await Event.countDocuments()).toBe(1);
    });

});
