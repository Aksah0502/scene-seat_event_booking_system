
const request = require("supertest");

const app = require("../src/app");

const User = require("../src/models/User");
const Event = require("../src/models/Event");
const Booking = require("../src/models/Booking");

const generateToken = require("../src/utils/generateToken");

let customerToken;
let adminToken;
let customerId;
let event;
let generalCategoryId;
let premiumCategoryId;

const futureDate = (hours) =>
    new Date(Date.now() + hours * 60 * 60 * 1000);

beforeEach(async () => {
    await Booking.deleteMany({});
    await Event.deleteMany({});
    await User.deleteMany({});

    const customer = await User.create({
        fullName: "Test Customer",
        email: "booking-customer@test.com",
        password: "CustomerPassword123",
        role: "customer"
    });

    const admin = await User.create({
        fullName: "Test Admin",
        email: "booking-admin@test.com",
        password: "AdminPassword123",
        role: "admin"
    });

    customerId = customer._id;
    customerToken = generateToken(customer);
    adminToken = generateToken(admin);

    event = await Event.create({
        eventCode: "BOOKING-TEST-001",
        name: "Booking Test Concert",
        description: "Testing ticket booking.",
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
                availableSeats: 100
            },
            {
                name: "Premium",
                price: 1499,
                totalSeats: 50,
                availableSeats: 50
            }
        ]
    });

    generalCategoryId =
        event.ticketCategories[0]._id.toString();

    premiumCategoryId =
        event.ticketCategories[1]._id.toString();
});

const bookTickets = (categoryId, tickets = 1, token = customerToken) =>
    request(app)
        .post(`/api/events/${event._id}/book`)
        .set("Authorization", `Bearer ${token}`)
        .send({
            ticketCategoryId: categoryId,
            tickets
        });

describe("Category-Based Ticket Booking API", () => {

    test("Should successfully book tickets", async () => {
        const response = await bookTickets(generalCategoryId, 2);

        expect(response.statusCode).toBe(201);
        expect(response.body.success).toBe(true);

        const updatedEvent = await Event.findById(event._id);

        expect(updatedEvent.ticketCategories[0].availableSeats).toBe(98);
        expect(updatedEvent.ticketCategories[1].availableSeats).toBe(50);

        const booking = await Booking.findOne({
            customer: customerId,
            event: event._id
        });

        expect(booking).not.toBeNull();
        expect(booking.tickets).toBe(2);
        expect(booking.status).toBe("confirmed");
    });


    test("Should calculate the total price correctly", async () => {
        const response = await bookTickets(premiumCategoryId, 2);

        expect(response.statusCode).toBe(201);

        const booking = await Booking.findOne({
            customer: customerId
        });

        expect(booking.unitPrice).toBe(1499);
        expect(booking.totalPrice).toBe(2998);
        expect(booking.ticketCategoryName).toBe("Premium");
    });


    test("Should preserve the booking price after event price changes", async () => {
        const response = await bookTickets(generalCategoryId, 2);

        expect(response.statusCode).toBe(201);

        await Event.updateOne(
            {
                _id: event._id,
                "ticketCategories._id": generalCategoryId
            },
            {
                $set: {
                    "ticketCategories.$.price": 799
                }
            }
        );

        const booking = await Booking.findOne({
            customer: customerId
        });

        expect(booking.unitPrice).toBe(499);
        expect(booking.totalPrice).toBe(998);
    });


    test("Should reject booking without authentication", async () => {
        const response = await request(app)
            .post(`/api/events/${event._id}/book`)
            .send({
                ticketCategoryId: generalCategoryId,
                tickets: 1
            });

        expect(response.statusCode).toBe(401);
    });


    test("Should reject admin booking", async () => {
        const response = await bookTickets(
            generalCategoryId,
            1,
            adminToken
        );

        expect(response.statusCode).toBe(403);
    });


    test("Should reject zero ticket quantity", async () => {
        const response = await bookTickets(generalCategoryId, 0);

        expect(response.statusCode).toBe(400);
    });


    test("Should reject negative ticket quantity", async () => {
        const response = await bookTickets(generalCategoryId, -2);

        expect(response.statusCode).toBe(400);
    });


    test("Should reject fractional ticket quantity", async () => {
        const response = await bookTickets(generalCategoryId, 1.5);

        expect(response.statusCode).toBe(400);
    });


    test("Should reject booking beyond available inventory", async () => {
        const response = await bookTickets(generalCategoryId, 101);

        expect(response.statusCode).toBe(409);

        const updatedEvent = await Event.findById(event._id);

        expect(updatedEvent.ticketCategories[0].availableSeats).toBe(100);
        expect(await Booking.countDocuments()).toBe(0);
    });


    test("Should reject booking for a nonexistent event", async () => {
        const response = await request(app)
            .post("/api/events/507f1f77bcf86cd799439011/book")
            .set("Authorization", `Bearer ${customerToken}`)
            .send({
                ticketCategoryId: generalCategoryId,
                tickets: 1
            });

        expect(response.statusCode).toBe(404);
    });


    test("Should reject booking for an invalid event ID", async () => {
        const response = await request(app)
            .post("/api/events/invalid-id/book")
            .set("Authorization", `Bearer ${customerToken}`)
            .send({
                ticketCategoryId: generalCategoryId,
                tickets: 1
            });

        expect(response.statusCode).toBe(400);
    });


    test("Should reject an invalid ticket category ID", async () => {
        const response = await bookTickets("invalid-category");

        expect(response.statusCode).toBe(400);
    });


    test("Should reject a nonexistent ticket category", async () => {
        const response = await bookTickets(
            "507f1f77bcf86cd799439011"
        );

        expect(response.statusCode).toBe(404);
    });


    test("Should reject booking for a cancelled event", async () => {
        await Event.findByIdAndUpdate(event._id, {
            status: "cancelled"
        });

        const response = await bookTickets(generalCategoryId);

        expect(response.statusCode).toBe(409);
    });


    test("Should reject booking for a past event", async () => {
        await Event.findByIdAndUpdate(event._id, {
            startsAt: new Date(Date.now() - 60 * 60 * 1000)
        });

        const response = await bookTickets(generalCategoryId);

        expect(response.statusCode).toBe(409);
    });


    test("Should prevent two customers from booking the last ticket", async () => {
        await Event.updateOne(
            {
                _id: event._id,
                "ticketCategories._id": generalCategoryId
            },
            {
                $set: {
                    "ticketCategories.$.totalSeats": 1,
                    "ticketCategories.$.availableSeats": 1
                }
            }
        );

        const secondCustomer = await User.create({
            fullName: "Second Customer",
            email: "second-booking-customer@test.com",
            password: "CustomerPassword123",
            role: "customer"
        });

        const secondToken = generateToken(secondCustomer);

        const [firstResponse, secondResponse] = await Promise.all([
            bookTickets(generalCategoryId, 1, customerToken),
            bookTickets(generalCategoryId, 1, secondToken)
        ]);

        const responses = [firstResponse, secondResponse];

        expect(
            responses.filter(response => response.statusCode === 201).length
        ).toBe(1);

        expect(
            responses.filter(response => response.statusCode === 409).length
        ).toBe(1);

        const updatedEvent = await Event.findById(event._id);

        expect(updatedEvent.ticketCategories[0].availableSeats).toBe(0);

        expect(await Booking.countDocuments({
            event: event._id,
            status: "confirmed"
        })).toBe(1);
    });

});
