
const request = require("supertest");

const app = require("../src/app");

const User = require("../src/models/User");
const Event = require("../src/models/Event");

const generateToken = require("../src/utils/generateToken");

let adminToken;
let customerToken;
let adminId;

const futureDate = (hours = 48) =>
    new Date(Date.now() + hours * 60 * 60 * 1000);

const eventData = (overrides = {}) => ({
    eventCode: `EVENT-${Math.random().toString(36).slice(2, 10).toUpperCase()}`,
    name: "Live Music Concert",
    description: "A live music concert.",
    venue: "JLN Stadium",
    category: "Concert",
    startsAt: futureDate(),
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
    await Event.deleteMany({});
    await User.deleteMany({});

    const admin = await User.create({
        fullName: "Test Admin",
        email: "admin-events@test.com",
        password: "AdminPassword123",
        role: "admin"
    });

    const customer = await User.create({
        fullName: "Test Customer",
        email: "customer-events@test.com",
        password: "CustomerPassword123",
        role: "customer"
    });

    adminId = admin._id;
    adminToken = generateToken(admin);
    customerToken = generateToken(customer);
});


describe("Event Listing and Search API", () => {

    test("Should allow guest event browsing without authentication", async () => {
        const response = await request(app)
            .get("/api/events");

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
    });


    test("Should allow customers to view upcoming published events", async () => {
        await createEvent();

        await createEvent({
            eventCode: "PAST-EVENT",
            startsAt: new Date(Date.now() - 24 * 60 * 60 * 1000)
        });

        await createEvent({
            eventCode: "CANCELLED-EVENT",
            status: "cancelled"
        });

        const response = await request(app)
            .get("/api/events")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.events.length).toBe(1);
        expect(response.body.data.events[0].name)
            .toBe("Live Music Concert");
    });


    test("Should allow admins to view upcoming events", async () => {
        await createEvent();

        const response = await request(app)
            .get("/api/events")
            .set("Authorization", `Bearer ${adminToken}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.data.events.length).toBe(1);
    });


    test("Should return pagination information", async () => {
        await createEvent();
        await createEvent({ eventCode: "EVENT-SECOND" });

        const response = await request(app)
            .get("/api/events?page=1&limit=1")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.data.events.length).toBe(1);
        expect(response.body.data.pagination.totalEvents).toBe(2);
        expect(response.body.data.pagination.totalPages).toBe(2);
    });


    test("Should reject invalid pagination parameters", async () => {
        const response = await request(app)
            .get("/api/events?page=0&limit=500")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(400);
    });


    test("Should search events by name, venue and category", async () => {
        await createEvent();

        await createEvent({
            eventCode: "TECH-CONFERENCE",
            name: "Technology Conference",
            venue: "Convention Centre",
            category: "Conference"
        });

        const response = await request(app)
            .get("/api/events/search?name=music&venue=JLN&category=concert")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.data.events.length).toBe(1);
        expect(response.body.data.events[0].eventCode)
            .not.toBe("TECH-CONFERENCE");
    });


    test("Should filter events by ticket category price range", async () => {
        await createEvent();

        const response = await request(app)
            .get("/api/events/search?minPrice=400&maxPrice=600")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.data.events.length).toBe(1);
    });


    test("Should match both price limits within the same ticket category", async () => {
        await createEvent({
            ticketCategories: [
                {
                    name: "General",
                    price: 100,
                    totalSeats: 100,
                    availableSeats: 80
                },
                {
                    name: "VVIP",
                    price: 1000,
                    totalSeats: 50,
                    availableSeats: 40
                }
            ]
        });

        const response = await request(app)
            .get("/api/events/search?minPrice=400&maxPrice=600")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.data.events.length).toBe(0);
    });


    test("Should filter events by date range", async () => {
        const startsAt = futureDate(48);

        await createEvent({ startsAt });

        await createEvent({
            eventCode: "LATER-EVENT",
            startsAt: futureDate(120),
            endsAt: futureDate(124)
        });

        const startDate = startsAt.toISOString();
        const endDate = futureDate(72).toISOString();

        const response = await request(app)
            .get(
                `/api/events/search?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`
            )
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.data.events.length).toBe(1);
    });


    test("Should reject invalid date filters", async () => {
        const response = await request(app)
            .get("/api/events/search?startDate=invalid-date")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(400);
    });


    test("Should reject minimum price greater than maximum price", async () => {
        const response = await request(app)
            .get("/api/events/search?minPrice=1000&maxPrice=100")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(400);
    });


    test("Should reject negative price filters", async () => {
        const response = await request(app)
            .get("/api/events/search?minPrice=-10")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(400);
    });


    test("Should retrieve event details including ticket categories", async () => {
        const event = await createEvent();

        const response = await request(app)
            .get(`/api/events/${event._id}`)
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.data.event.name).toBe("Live Music Concert");
        expect(response.body.data.event.ticketCategories.length).toBe(2);
    });


    test("Should reject an invalid event ID", async () => {
        const response = await request(app)
            .get("/api/events/invalid-id")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(400);
    });


    test("Should return 404 for a nonexistent event", async () => {
        const response = await request(app)
            .get("/api/events/507f1f77bcf86cd799439011")
            .set("Authorization", `Bearer ${customerToken}`);

        expect(response.statusCode).toBe(404);
    });

});
