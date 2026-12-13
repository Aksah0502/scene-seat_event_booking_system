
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
let generalCategoryId;
let premiumCategoryId;

const futureDate = (hours) =>
    new Date(Date.now() + hours * 60 * 60 * 1000);

const book = (token, categoryId, tickets) =>
    request(app)
        .post(`/api/events/${event._id}/book`)
        .set("Authorization", `Bearer ${token}`)
        .send({
            ticketCategoryId: categoryId,
            tickets
        });

const cancel = (token, bookingId) =>
    request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set("Authorization", `Bearer ${token}`);

beforeEach(async () => {
    await Booking.deleteMany({});
    await Event.deleteMany({});
    await User.deleteMany({});

    customer = await User.create({
        fullName: "Lifecycle Customer",
        email: "lifecycle-customer@test.com",
        password: "CustomerPassword123",
        role: "customer"
    });

    secondCustomer = await User.create({
        fullName: "Second Lifecycle Customer",
        email: "lifecycle-second@test.com",
        password: "CustomerPassword123",
        role: "customer"
    });

    admin = await User.create({
        fullName: "Lifecycle Admin",
        email: "lifecycle-admin@test.com",
        password: "AdminPassword123",
        role: "admin"
    });

    customerToken = generateToken(customer);
    secondCustomerToken = generateToken(secondCustomer);
    adminToken = generateToken(admin);

    event = await Event.create({
        eventCode: "LIFECYCLE-001",
        name: "Seat & Scene Lifecycle Concert",
        description: "End-to-end integration test.",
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

    generalCategoryId = event.ticketCategories[0]._id.toString();
    premiumCategoryId = event.ticketCategories[1]._id.toString();
});

describe("Complete Booking Lifecycle", () => {

    test("Should book, retrieve, cancel and restore tickets correctly", async () => {
        // 1. Customer books two Premium tickets.
        const bookingResponse = await book(
            customerToken,
            premiumCategoryId,
            2
        );

        expect(bookingResponse.statusCode).toBe(201);

        const bookingId = bookingResponse.body.data.booking._id;

        // 2. Check Premium inventory deduction.
        let updatedEvent = await Event.findById(event._id);

        expect(updatedEvent.ticketCategories[1].availableSeats).toBe(48);

        // General inventory remains unchanged.
        expect(updatedEvent.ticketCategories[0].availableSeats).toBe(100);

        // 3. Customer checks My Bookings.
        const myBookingsResponse = await request(app)
            .get("/api/bookings/me")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(myBookingsResponse.statusCode).toBe(200);
        expect(myBookingsResponse.body.data.bookings.length).toBe(1);

        const booking = myBookingsResponse.body.data.bookings[0];

        expect(booking._id).toBe(bookingId);
        expect(booking.status).toBe("confirmed");
        expect(booking.tickets).toBe(2);
        expect(booking.unitPrice).toBe(1499);
        expect(booking.totalPrice).toBe(2998);

        // 4. Customer cancels the booking.
        const cancellationResponse = await cancel(
            customerToken,
            bookingId
        );

        expect(cancellationResponse.statusCode).toBe(200);
        expect(cancellationResponse.body.data.booking.status)
            .toBe("cancelled");

        // 5. Confirm inventory restoration.
        updatedEvent = await Event.findById(event._id);

        expect(updatedEvent.ticketCategories[1].availableSeats).toBe(50);
        expect(updatedEvent.ticketCategories[0].availableSeats).toBe(100);

        // 6. Confirm booking history is retained.
        const savedBooking = await Booking.findById(bookingId);

        expect(savedBooking).not.toBeNull();
        expect(savedBooking.status).toBe("cancelled");
        expect(savedBooking.cancelledAt).toBeDefined();

        // 7. Verify cancelled booking appears in history.
        const cancelledBookings = await request(app)
            .get("/api/bookings/me?status=cancelled")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(cancelledBookings.statusCode).toBe(200);
        expect(cancelledBookings.body.data.bookings.length).toBe(1);
    });


    test("Should prevent two customers from purchasing the last ticket", async () => {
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

        const responses = await Promise.all([
            book(customerToken, generalCategoryId, 1),
            book(secondCustomerToken, generalCategoryId, 1)
        ]);

        expect(
            responses.filter(response => response.statusCode === 201).length
        ).toBe(1);

        expect(
            responses.filter(response => response.statusCode === 409).length
        ).toBe(1);

        const updatedEvent = await Event.findById(event._id);

        expect(updatedEvent.ticketCategories[0].availableSeats).toBe(0);

        expect(
            await Booking.countDocuments({
                event: event._id,
                status: "confirmed"
            })
        ).toBe(1);
    });


    test("Should restore inventory only once during concurrent cancellation", async () => {
        const bookingResponse = await book(
            customerToken,
            generalCategoryId,
            2
        );

        expect(bookingResponse.statusCode).toBe(201);

        const bookingId = bookingResponse.body.data.booking._id;

        const responses = await Promise.all([
            cancel(customerToken, bookingId),
            cancel(customerToken, bookingId)
        ]);

        expect(
            responses.filter(response => response.statusCode === 200).length
        ).toBe(1);

        expect(
            responses.filter(response => response.statusCode === 409).length
        ).toBe(1);

        const updatedEvent = await Event.findById(event._id);

        expect(updatedEvent.ticketCategories[0].availableSeats).toBe(100);

        const savedBooking = await Booking.findById(bookingId);

        expect(savedBooking.status).toBe("cancelled");
    });


    test("Should prevent one customer from viewing another customer's bookings", async () => {
        await book(customerToken, generalCategoryId, 1);

        const response = await request(app)
            .get("/api/bookings/me")
            .set("Authorization", `Bearer ${secondCustomerToken}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.data.bookings.length).toBe(0);
    });

});
