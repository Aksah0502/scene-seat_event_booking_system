
const request = require("supertest");

const app = require("../src/app");

const User = require("../src/models/User");
const Event = require("../src/models/Event");
const Booking = require("../src/models/Booking");

const generateToken = require("../src/utils/generateToken");

let adminToken;
let customerToken;
let adminId;
let customerId;

const futureDate = (hours) =>
    new Date(Date.now() + hours * 60 * 60 * 1000);

const eventData = (overrides = {}) => ({
    eventCode: "ADMIN-EVENT-001",
    name: "Live Music Concert",
    description: "Original description.",
    venue: "JLN Stadium",
    category: "Concert",
    startsAt: futureDate(48),
    endsAt: futureDate(52),
    ticketCategories: [
        {
            name: "General",
            price: 100,
            totalSeats: 100,
            availableSeats: 80
        },
        {
            name: "Premium",
            price: 500,
            totalSeats: 50,
            availableSeats: 40
        }
    ],
    status: "published",
    ...overrides
});

const createEvent = (overrides = {}) =>
    Event.create({
        ...eventData(overrides),
        createdBy: adminId
    });


beforeEach(async () => {
    await Booking.deleteMany({});
    await Event.deleteMany({});
    await User.deleteMany({});

    const admin = await User.create({
        fullName: "Test Admin",
        email: "admin-event-admin@test.com",
        password: "AdminPassword123",
        role: "admin"
    });

    const customer = await User.create({
        fullName: "Test Customer",
        email: "customer-event-admin@test.com",
        password: "CustomerPassword123",
        role: "customer"
    });

    adminId = admin._id;
    customerId = customer._id;

    adminToken = generateToken(admin);
    customerToken = generateToken(customer);
});


describe("Admin Event Management API", () => {

    test("Should allow admin to update event details", async () => {
        const event = await createEvent();

        const response = await request(app)
            .put(`/api/events/${event._id}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                name: "Updated Concert",
                venue: "New Stadium"
            });
        
        console.log("TEST 1:", response.statusCode, response.body);    
        expect(response.statusCode).toBe(200);
        expect(response.body.data.event.name).toBe("Updated Concert");
        expect(response.body.data.event.venue).toBe("New Stadium");
    });


    test("Should reject event updates from customers", async () => {
        const event = await createEvent();

        const response = await request(app)
            .put(`/api/events/${event._id}`)
            .set("Authorization", `Bearer ${customerToken}`)
            .send({
                name: "Unauthorized Update"
            });

        expect(response.statusCode).toBe(403);
    });


    test("Should reject event update without authentication", async () => {
        const event = await createEvent();

        const response = await request(app)
            .put(`/api/events/${event._id}`)
            .send({
                name: "Unauthorized Update"
            });

        expect(response.statusCode).toBe(401);
    });


    test("Should reject duplicate event codes", async () => {
        const firstEvent = await createEvent();

        await createEvent({
            eventCode: "ADMIN-EVENT-002"
        });

        const response = await request(app)
            .put(`/api/events/${firstEvent._id}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                eventCode: "ADMIN-EVENT-002"
            });
        console.log("TEST 2:", response.statusCode, response.body);
        expect(response.statusCode).toBe(409);
    });


    test("Should preserve sold seats when updating category capacity", async () => {
        const event = await createEvent();

        const generalId = event.ticketCategories[0]._id;
        const premiumId = event.ticketCategories[1]._id;

        const response = await request(app)
            .put(`/api/events/${event._id}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ticketCategories: [
                    {
                        _id: generalId.toString(),
                        name: "General",
                        price: 150,
                        totalSeats: 150
                    },
                    {
                        _id: premiumId.toString(),
                        name: "Premium",
                        price: 600,
                        totalSeats: 50
                    }
                ]
            });
        console.log("TEST 3:", response.statusCode, response.body);
        expect(response.statusCode).toBe(200);

        const updatedEvent = await Event.findById(event._id);

        expect(updatedEvent.ticketCategories[0].availableSeats).toBe(130);
        expect(updatedEvent.ticketCategories[0].totalSeats).toBe(150);
        expect(updatedEvent.ticketCategories[0].price).toBe(150);
        expect(updatedEvent.ticketCategories[0]._id.toString())
            .toBe(generalId.toString());
    });


    test("Should reject reducing category capacity below sold seats", async () => {
        const event = await createEvent();

        const response = await request(app)
            .put(`/api/events/${event._id}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ticketCategories: [
                    {
                        _id: event.ticketCategories[0]._id.toString(),
                        name: "General",
                        price: 100,
                        totalSeats: 10
                    },
                    {
                        _id: event.ticketCategories[1]._id.toString(),
                        name: "Premium",
                        price: 500,
                        totalSeats: 50
                    }
                ]
            });

        expect(response.statusCode).toBe(400);
    });


    test("Should not remove a category with sold tickets", async () => {
        const event = await createEvent();

        const response = await request(app)
            .put(`/api/events/${event._id}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ticketCategories: [
                    {
                        _id: event.ticketCategories[0]._id.toString(),
                        name: "General",
                        price: 100,
                        totalSeats: 100
                    }
                ]
            });

        expect(response.statusCode).toBe(400);
    });


    test("Should allow adding a new ticket category", async () => {
        const event = await createEvent();

        const response = await request(app)
            .put(`/api/events/${event._id}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ticketCategories: [
                    {
                        _id: event.ticketCategories[0]._id.toString(),
                        name: "General",
                        price: 100,
                        totalSeats: 100
                    },
                    {
                        _id: event.ticketCategories[1]._id.toString(),
                        name: "Premium",
                        price: 500,
                        totalSeats: 50
                    },
                    {
                        name: "VVIP",
                        price: 1000,
                        totalSeats: 20
                    }
                ]
            });
        console.log("TEST 4:", response.statusCode, response.body);
        expect(response.statusCode).toBe(200);

        const updatedEvent = await Event.findById(event._id);

        expect(updatedEvent.ticketCategories.length).toBe(3);
        expect(updatedEvent.ticketCategories[2].availableSeats).toBe(20);
    });


    test("Should reject an empty update body", async () => {
        const event = await createEvent();

        const response = await request(app)
            .put(`/api/events/${event._id}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({});

        expect(response.statusCode).toBe(400);
    });


    test("Should reject an invalid event ID during update", async () => {
        const response = await request(app)
            .put("/api/events/invalid-id")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                name: "Updated Concert"
            });

        expect(response.statusCode).toBe(400);
    });


    test("Should allow admin to delete an event without bookings", async () => {
        const event = await createEvent();

        const response = await request(app)
            .delete(`/api/events/${event._id}`)
            .set("Authorization", `Bearer ${adminToken}`);

        expect(response.statusCode).toBe(200);
        expect(await Event.findById(event._id)).toBeNull();
    });


    test("Should prevent customers from deleting events", async () => {
        const event = await createEvent();

        const response = await request(app)
            .delete(`/api/events/${event._id}`)
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(403);
    });


    test("Should prevent deleting an event with booking history", async () => {
        const event = await createEvent();

        await Booking.create({
            customer: customerId,
            event: event._id,
            ticketCategoryId: event.ticketCategories[0]._id,
            ticketCategoryName: "General",
            tickets: 1,
            unitPrice: 100,
            totalPrice: 100,
            status: "confirmed"
        });

        const response = await request(app)
            .delete(`/api/events/${event._id}`)
            .set("Authorization", `Bearer ${adminToken}`);

        expect(response.statusCode).toBe(409);
        expect(await Event.findById(event._id)).not.toBeNull();
    });


    test("Should return 404 when deleting a nonexistent event", async () => {
        const response = await request(app)
            .delete("/api/events/507f1f77bcf86cd799439011")
            .set("Authorization", `Bearer ${adminToken}`);

        expect(response.statusCode).toBe(404);
    });

});
