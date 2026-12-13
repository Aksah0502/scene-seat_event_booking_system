
const request = require("supertest");

const app = require("../src/app");

const User = require("../src/models/User");
const Event = require("../src/models/Event");
const Booking = require("../src/models/Booking");

const generateToken = require("../src/utils/generateToken");

let customer;
let secondCustomer;
let admin;

let customerToken;
let secondCustomerToken;
let adminToken;

let event;
let categoryId;

const futureDate = (hours) =>
    new Date(Date.now() + hours * 60 * 60 * 1000);

const createBooking = async (owner, overrides = {}) => {
    return Booking.create({
        customer: owner._id,
        event: event._id,
        ticketCategoryId: categoryId,
        ticketCategoryName: "General",
        tickets: 2,
        unitPrice: 499,
        totalPrice: 998,
        status: "confirmed",
        bookedAt: new Date(),
        ...overrides
    });
};

beforeEach(async () => {
    await Booking.deleteMany({});
    await Event.deleteMany({});
    await User.deleteMany({});

    customer = await User.create({
        fullName: "Test Customer",
        email: "management-customer@test.com",
        password: "CustomerPassword123",
        role: "customer"
    });

    secondCustomer = await User.create({
        fullName: "Second Customer",
        email: "management-second@test.com",
        password: "CustomerPassword123",
        role: "customer"
    });

    admin = await User.create({
        fullName: "Test Admin",
        email: "management-admin@test.com",
        password: "AdminPassword123",
        role: "admin"
    });

    customerToken = generateToken(customer);
    secondCustomerToken = generateToken(secondCustomer);
    adminToken = generateToken(admin);

    event = await Event.create({
        eventCode: "BOOKING-MANAGEMENT-001",
        name: "Management Test Concert",
        description: "Testing booking management.",
        venue: "JLN Stadium",
        category: "Concert",
        startsAt: futureDate(48),
        endsAt: futureDate(52),
        status: "published",
        createdBy: admin._id,
        ticketCategories: [
            {
                name: "General",
                price: 499,
                totalSeats: 100,
                availableSeats: 98
            },
            {
                name: "Premium",
                price: 1499,
                totalSeats: 50,
                availableSeats: 50
            }
        ]
    });

    categoryId = event.ticketCategories[0]._id;
});

describe("My Bookings API", () => {

    test("Should reject unauthenticated access", async () => {
        const response = await request(app)
            .get("/api/bookings/me");

        expect(response.statusCode).toBe(401);
    });


    test("Should reject admin access to customer bookings", async () => {
        const response = await request(app)
            .get("/api/bookings/me")
            .set("Authorization", `Bearer ${adminToken}`);

        expect(response.statusCode).toBe(403);
    });


    test("Should return only the logged-in customer's bookings", async () => {
        await createBooking(customer);

        await createBooking(secondCustomer, {
            ticketCategoryName: "Premium"
        });

        const response = await request(app)
            .get("/api/bookings/me")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.data.bookings.length).toBe(1);

        expect(
            response.body.data.bookings[0].customer.toString()
        ).toBe(customer._id.toString());

        expect(
            response.body.data.bookings[0].event.name
        ).toBe("Management Test Concert");
    });


    test("Should filter bookings by status", async () => {
        await createBooking(customer);

        await createBooking(customer, {
            status: "cancelled",
            cancelledAt: new Date()
        });

        const response = await request(app)
            .get("/api/bookings/me?status=confirmed")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.data.bookings.length).toBe(1);
        expect(response.body.data.bookings[0].status).toBe("confirmed");
    });


    test("Should reject invalid booking status filters", async () => {
        const response = await request(app)
            .get("/api/bookings/me?status=pending")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(400);
    });


    test("Should support pagination", async () => {
        await createBooking(customer);
        await createBooking(customer);
        await createBooking(customer);

        const response = await request(app)
            .get("/api/bookings/me?page=1&limit=2")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.data.bookings.length).toBe(2);
        expect(response.body.data.pagination.totalBookings).toBe(3);
        expect(response.body.data.pagination.totalPages).toBe(2);
    });

});


describe("Booking Cancellation API", () => {

    test("Should successfully cancel own booking", async () => {
        const booking = await createBooking(customer);

        const response = await request(app)
            .post(`/api/bookings/${booking._id}/cancel`)
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.data.booking.status).toBe("cancelled");

        const updatedBooking = await Booking.findById(booking._id);

        expect(updatedBooking.status).toBe("cancelled");
        expect(updatedBooking.cancelledAt).toBeDefined();
    });


    test("Should restore tickets to the original category", async () => {
        const booking = await createBooking(customer);

        await request(app)
            .post(`/api/bookings/${booking._id}/cancel`)
            .set("Authorization", `Bearer ${customerToken}`);

        const updatedEvent = await Event.findById(event._id);

        expect(updatedEvent.ticketCategories[0].availableSeats).toBe(100);

        // Premium inventory must remain unchanged.
        expect(updatedEvent.ticketCategories[1].availableSeats).toBe(50);
    });


    test("Should not allow cancellation by another customer", async () => {
        const booking = await createBooking(customer);

        const response = await request(app)
            .post(`/api/bookings/${booking._id}/cancel`)
            .set("Authorization", `Bearer ${secondCustomerToken}`);

        expect(response.statusCode).toBe(404);

        const updatedBooking = await Booking.findById(booking._id);
        const updatedEvent = await Event.findById(event._id);

        expect(updatedBooking.status).toBe("confirmed");
        expect(updatedEvent.ticketCategories[0].availableSeats).toBe(98);
    });


    test("Should not allow a customer to cancel twice", async () => {
        const booking = await createBooking(customer);

        const firstResponse = await request(app)
            .post(`/api/bookings/${booking._id}/cancel`)
            .set("Authorization", `Bearer ${customerToken}`);

        expect(firstResponse.statusCode).toBe(200);

        const secondResponse = await request(app)
            .post(`/api/bookings/${booking._id}/cancel`)
            .set("Authorization", `Bearer ${customerToken}`);

        expect(secondResponse.statusCode).toBe(409);

        const updatedEvent = await Event.findById(event._id);

        // Inventory must be restored only once.
        expect(updatedEvent.ticketCategories[0].availableSeats).toBe(100);
    });


    test("Should reject cancellation after event starts", async () => {
        const booking = await createBooking(customer);

        await Event.findByIdAndUpdate(event._id, {
            startsAt: new Date(Date.now() - 60 * 60 * 1000)
        });

        const response = await request(app)
            .post(`/api/bookings/${booking._id}/cancel`)
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(409);

        const updatedBooking = await Booking.findById(booking._id);
        const updatedEvent = await Event.findById(event._id);

        expect(updatedBooking.status).toBe("confirmed");
        expect(updatedEvent.ticketCategories[0].availableSeats).toBe(98);
    });


    test("Should reject unauthenticated cancellation", async () => {
        const booking = await createBooking(customer);

        const response = await request(app)
            .post(`/api/bookings/${booking._id}/cancel`);

        expect(response.statusCode).toBe(401);
    });


    test("Should reject admin cancellation", async () => {
        const booking = await createBooking(customer);

        const response = await request(app)
            .post(`/api/bookings/${booking._id}/cancel`)
            .set("Authorization", `Bearer ${adminToken}`);

        expect(response.statusCode).toBe(403);
    });


    test("Should reject an invalid booking ID", async () => {
        const response = await request(app)
            .post("/api/bookings/invalid-id/cancel")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(400);
    });


    test("Should return 404 for a nonexistent booking", async () => {
        const response = await request(app)
            .post("/api/bookings/507f1f77bcf86cd799439011/cancel")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(404);
    });

});
