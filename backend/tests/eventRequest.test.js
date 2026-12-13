const mongoose = require("mongoose");
const request = require("supertest");

const app = require("../src/app");

const User = require("../src/models/User");
const EventRequest = require("../src/models/EventRequest");

const generateToken = require("../src/utils/generateToken");

let adminToken;
let customerToken;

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

    const customer = await User.create({
        fullName: "Test Organizer",
        email: "organizer@test.com",
        phone: "9876543210",
        password: "OrganizerPassword123",
        role: "customer"
    });
    customerToken = generateToken(customer);
});


describe("Event Request API", () => {

    test("Should accept an authenticated complete event request for admin review", async () => {
        const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        const endsAt = new Date(Date.now() + 26 * 60 * 60 * 1000).toISOString();
        const response = await request(app)
            .post("/api/event-requests")
            .set("Authorization", `Bearer ${customerToken}`)
            .field("phone", "9876543210")
            .field("proposedEventName", sampleRequest.proposedEventName)
            .field("category", "Music & Concerts")
            .field("artists", JSON.stringify(["Test Artist"]))
            .field("description", sampleRequest.message)
            .field("startsAt", startsAt)
            .field("endsAt", endsAt)
            .field("startTime", "18:00")
            .field("endTime", "20:00")
            .field("venueName", "JLN Stadium")
            .field("city", "Delhi")
            .field("fullAddress", "Jawaharlal Nehru Stadium, New Delhi")
            .field("ticketCategories", JSON.stringify([{ name: "General", price: 499, quantity: 100, maxPerBooking: 5 }]))
            .attach("poster", Buffer.from("poster test"), { filename: "poster.jpg", contentType: "image/jpeg" })
            .attach("verificationDocuments", Buffer.from("%PDF test"), { filename: "agreement.pdf", contentType: "application/pdf" });

        expect(response.statusCode).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.data.status).toBe("pending");

        const savedRequest = await EventRequest.findById(response.body.data.requestId);

        expect(savedRequest).not.toBeNull();
        expect(savedRequest.status).toBe("pending");
        expect(savedRequest.submittedBy.toString()).not.toBe("");
        expect(savedRequest.expectedCapacity).toBe(100);
        expect(savedRequest.ticketCategories[0].name).toBe("General");
        expect(savedRequest.poster.url).toContain("/uploads/event-requests/media/");
        expect(savedRequest.verificationDocuments[0].storageType).toBe("private");
    });


    test("Should reject event requests without authentication", async () => {
        const response = await request(app)
            .post("/api/event-requests")
            .send(sampleRequest);

        expect(response.statusCode).toBe(401);
    });


    test("Should reject an invalid event request", async () => {
        const response = await request(app)
            .post("/api/event-requests")
            .set("Authorization", `Bearer ${customerToken}`)
            .field("phone", "abc")
            .field("proposedEventName", "C")
            .field("description", "Short");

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
