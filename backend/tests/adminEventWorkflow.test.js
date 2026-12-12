const request = require("supertest");

const app = require("../src/app");

const User = require("../src/models/User");
const Event = require("../src/models/Event");
const EventRequest = require("../src/models/EventRequest");

const generateToken = require("../src/utils/generateToken");

let adminToken;
let requestId;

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
    eventCode: "SSC-CONCERT-001",
    name: "Live Music Concert 2027",
    description: "A live music concert.",
    category: "Concert",
    venue: "JLN Stadium",
    startsAt: "2027-06-15T18:00:00.000Z",
    endsAt: "2027-06-15T22:00:00.000Z",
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
        email: "admin@test.com",
        password: "AdminPassword123",
        role: "admin"
    });

    adminToken = generateToken(admin);

    const eventRequest = await EventRequest.create(sampleRequest);
    requestId = eventRequest._id;
});


describe("Admin Event Request Workflow", () => {

    test("Should approve a pending request", async () => {
        const response = await request(app)
            .patch(`/api/admin/event-requests/${requestId}/approve`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                adminNotes: "Approved."
            });

        expect(response.statusCode).toBe(200);
        expect(response.body.data.request.status).toBe("approved");
    });


    test("Should reject a pending request", async () => {
        const response = await request(app)
            .patch(`/api/admin/event-requests/${requestId}/reject`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                adminNotes: "Venue unavailable."
            });

        expect(response.statusCode).toBe(200);
        expect(response.body.data.request.status).toBe("rejected");
    });


    test("Should not approve an already rejected request", async () => {
        await EventRequest.findByIdAndUpdate(requestId, {
            status: "rejected"
        });

        const response = await request(app)
            .patch(`/api/admin/event-requests/${requestId}/approve`)
            .set("Authorization", `Bearer ${adminToken}`);

        expect(response.statusCode).toBe(409);
    });


    test("Should not create an event from a pending request", async () => {
        const response = await request(app)
            .post(`/api/admin/event-requests/${requestId}/create-event`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send(eventPayload);

        expect(response.statusCode).toBe(409);

        expect(await Event.countDocuments()).toBe(0);
    });


    test("Should create an event from an approved request", async () => {
        await EventRequest.findByIdAndUpdate(requestId, {
            status: "approved"
        });

        const response = await request(app)
            .post(`/api/admin/event-requests/${requestId}/create-event`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send(eventPayload);

        expect(response.statusCode).toBe(201);
        expect(response.body.success).toBe(true);

        const event = await Event.findOne({
            eventCode: "SSC-CONCERT-001"
        });

        expect(event).not.toBeNull();
        expect(event.ticketCategories.length).toBe(3);

        expect(event.ticketCategories[0].availableSeats).toBe(10000);
        expect(event.ticketCategories[1].availableSeats).toBe(3000);
        expect(event.ticketCategories[2].availableSeats).toBe(2000);

        const savedRequest = await EventRequest.findById(requestId);

        expect(savedRequest.createdEvent.toString()).toBe(
            event._id.toString()
        );
    });


    test("Should reject incorrect category capacity", async () => {
        await EventRequest.findByIdAndUpdate(requestId, {
            status: "approved"
        });

        const invalidPayload = {
            ...eventPayload,
            ticketCategories: [
                {
                    name: "General",
                    price: 499,
                    totalSeats: 10000
                },
                {
                    name: "Premium",
                    price: 1499,
                    totalSeats: 2000
                }
            ]
        };

        const response = await request(app)
            .post(`/api/admin/event-requests/${requestId}/create-event`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send(invalidPayload);

        expect(response.statusCode).toBe(400);
        expect(await Event.countDocuments()).toBe(0);

        // Transaction must roll back the attempted request link.
        const savedRequest = await EventRequest.findById(requestId);
        expect(savedRequest.createdEvent).toBeFalsy();
    });


    test("Should prevent creating two events from one request", async () => {
        await EventRequest.findByIdAndUpdate(requestId, {
            status: "approved"
        });

        const firstResponse = await request(app)
            .post(`/api/admin/event-requests/${requestId}/create-event`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send(eventPayload);

        expect(firstResponse.statusCode).toBe(201);

        const secondResponse = await request(app)
            .post(`/api/admin/event-requests/${requestId}/create-event`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ...eventPayload,
                eventCode: "SSC-CONCERT-002"
            });

        expect(secondResponse.statusCode).toBe(409);
        expect(await Event.countDocuments()).toBe(1);
    });

});