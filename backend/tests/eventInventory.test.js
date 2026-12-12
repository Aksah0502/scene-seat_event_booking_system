
const request = require("supertest");

const app = require("../src/app");

const User = require("../src/models/User");
const Event = require("../src/models/Event");

const generateToken = require("../src/utils/generateToken");

let adminToken;
let customerToken;
let adminId;

let event;
let generalCategoryId;
let premiumCategoryId;

const futureDate = (hours) =>
    new Date(Date.now() + hours * 60 * 60 * 1000);

beforeEach(async () => {
    await Event.deleteMany({});
    await User.deleteMany({});

    const admin = await User.create({
        fullName: "Inventory Admin",
        email: "inventory-admin@test.com",
        password: "AdminPassword123",
        role: "admin"
    });

    const customer = await User.create({
        fullName: "Inventory Customer",
        email: "inventory-customer@test.com",
        password: "CustomerPassword123",
        role: "customer"
    });

    adminId = admin._id;
    adminToken = generateToken(admin);
    customerToken = generateToken(customer);

    event = await Event.create({
        eventCode: "INVENTORY-001",
        name: "Inventory Test Concert",
        description: "Testing category inventory.",
        venue: "JLN Stadium",
        category: "Concert",
        startsAt: futureDate(48),
        endsAt: futureDate(52),
        status: "published",
        createdBy: adminId,
        ticketCategories: [
            {
                name: "General",
                price: 500,
                totalSeats: 100,
                availableSeats: 80
            },
            {
                name: "Premium",
                price: 1500,
                totalSeats: 50,
                availableSeats: 40
            }
        ]
    });

    generalCategoryId = event.ticketCategories[0]._id.toString();
    premiumCategoryId = event.ticketCategories[1]._id.toString();
});

describe("Admin Ticket Inventory API", () => {

    test("Should add seats to the selected category", async () => {
        const response = await request(app)
            .post(`/api/events/${event._id}/add-seats`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ticketCategoryId: generalCategoryId,
                seats: 20
            });

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);

        const updatedEvent = await Event.findById(event._id);

        expect(updatedEvent.ticketCategories[0].totalSeats).toBe(120);
        expect(updatedEvent.ticketCategories[0].availableSeats).toBe(100);

        // Premium inventory must remain unchanged.
        expect(updatedEvent.ticketCategories[1].totalSeats).toBe(50);
        expect(updatedEvent.ticketCategories[1].availableSeats).toBe(40);
    });


    test("Should allow admin to add seats", async () => {
        const response = await request(app)
            .post(`/api/events/${event._id}/add-seats`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ticketCategoryId: premiumCategoryId,
                seats: 10
            });

        expect(response.statusCode).toBe(200);
        expect(response.body.data.ticketCategory.availableSeats).toBe(50);
    });


    test("Should reject unauthenticated inventory updates", async () => {
        const response = await request(app)
            .post(`/api/events/${event._id}/add-seats`)
            .send({
                ticketCategoryId: generalCategoryId,
                seats: 10
            });

        expect(response.statusCode).toBe(401);
    });


    test("Should reject customer inventory updates", async () => {
        const response = await request(app)
            .post(`/api/events/${event._id}/add-seats`)
            .set("Authorization", `Bearer ${customerToken}`)
            .send({
                ticketCategoryId: generalCategoryId,
                seats: 10
            });

        expect(response.statusCode).toBe(403);
    });


    test("Should reject zero seats", async () => {
        const response = await request(app)
            .post(`/api/events/${event._id}/add-seats`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ticketCategoryId: generalCategoryId,
                seats: 0
            });

        expect(response.statusCode).toBe(400);
    });


    test("Should reject negative seats", async () => {
        const response = await request(app)
            .post(`/api/events/${event._id}/add-seats`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ticketCategoryId: generalCategoryId,
                seats: -10
            });

        expect(response.statusCode).toBe(400);
    });


    test("Should reject fractional seat quantities", async () => {
        const response = await request(app)
            .post(`/api/events/${event._id}/add-seats`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ticketCategoryId: generalCategoryId,
                seats: 2.5
            });

        expect(response.statusCode).toBe(400);
    });


    test("Should reject an invalid event ID", async () => {
        const response = await request(app)
            .post("/api/events/invalid-id/add-seats")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ticketCategoryId: generalCategoryId,
                seats: 10
            });

        expect(response.statusCode).toBe(400);
    });


    test("Should reject an invalid category ID", async () => {
        const response = await request(app)
            .post(`/api/events/${event._id}/add-seats`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ticketCategoryId: "invalid-category",
                seats: 10
            });

        expect(response.statusCode).toBe(400);
    });


    test("Should return 404 for a nonexistent category", async () => {
        const nonexistentCategoryId =
            "507f1f77bcf86cd799439011";

        const response = await request(app)
            .post(`/api/events/${event._id}/add-seats`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ticketCategoryId: nonexistentCategoryId,
                seats: 10
            });

        expect(response.statusCode).toBe(404);
    });


    test("Should return 404 for a nonexistent event", async () => {
        const response = await request(app)
            .post("/api/events/507f1f77bcf86cd799439011/add-seats")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ticketCategoryId: generalCategoryId,
                seats: 10
            });

        expect(response.statusCode).toBe(404);
    });


    test("Should reject inventory additions to cancelled events", async () => {
        await Event.findByIdAndUpdate(event._id, {
            status: "cancelled"
        });

        const response = await request(app)
            .post(`/api/events/${event._id}/add-seats`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ticketCategoryId: generalCategoryId,
                seats: 10
            });

        expect(response.statusCode).toBe(409);
    });


    test("Should reject inventory additions to past events", async () => {
        await Event.findByIdAndUpdate(event._id, {
            startsAt: new Date(Date.now() - 60 * 60 * 1000)
        });

        const response = await request(app)
            .post(`/api/events/${event._id}/add-seats`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                ticketCategoryId: generalCategoryId,
                seats: 10
            });

        expect(response.statusCode).toBe(409);
    });


    test("Should preserve concurrent inventory increments", async () => {
        const endpoint = `/api/events/${event._id}/add-seats`;

        const [first, second] = await Promise.all([
            request(app)
                .post(endpoint)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({
                    ticketCategoryId: generalCategoryId,
                    seats: 10
                }),

            request(app)
                .post(endpoint)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({
                    ticketCategoryId: generalCategoryId,
                    seats: 15
                })
        ]);

        expect(first.statusCode).toBe(200);
        expect(second.statusCode).toBe(200);

        const updatedEvent = await Event.findById(event._id);

        expect(updatedEvent.ticketCategories[0].totalSeats).toBe(125);
        expect(updatedEvent.ticketCategories[0].availableSeats).toBe(105);
    });

});
