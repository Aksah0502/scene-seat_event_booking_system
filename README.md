## Backend Features

### Authentication
- Customer registration and login.
- JWT-based authentication.
- Role-based authorization for administrators and customers.

### Event Requests and Administration
- Public event request submission.
- Admin review, approval and rejection.
- Event creation from approved requests.
- Unique event codes.
- Event listing, search and filtering.
- Event update and deletion.
- General, Premium and VVIP ticket categories.
- Independent category-wise ticket inventory.
- Admin Add Seats functionality.

### Ticket Booking
- Category-based ticket booking.
- Atomic inventory deduction using MongoDB transactions.
- Prevention of overselling.
- Booking price snapshot at the time of purchase.
- Customer-specific booking history.
- Booking cancellation and inventory restoration.
- Prevention of duplicate cancellation.

## API Endpoints

| Method | Endpoint | Access |
|---|---|---|
| POST | /api/auth/register | Public |
| POST | /api/auth/login | Public |
| POST | /api/event-requests | Public |
| GET | /api/admin/event-requests | Admin |
| GET | /api/admin/event-requests/:id | Admin |
| PATCH | /api/admin/event-requests/:id/approve | Admin |
| PATCH | /api/admin/event-requests/:id/reject | Admin |
| POST | /api/admin/event-requests/:id/create-event | Admin |
| POST | /api/events | Admin |
| GET | /api/events | Customer / Admin |
| GET | /api/events/search | Customer / Admin |
| GET | /api/events/:id | Customer / Admin |
| PUT | /api/events/:id | Admin |
| DELETE | /api/events/:id | Admin |
| POST | /api/events/:id/add-seats | Admin |
| POST | /api/events/:id/book | Customer |
| GET | /api/bookings/me | Customer |
| POST | /api/bookings/:id/cancel | Customer |

## Database and Transaction Strategy

MongoDB with Mongoose is used for persistent storage.

Ticket categories are embedded within Event documents. Each category maintains its own ticket price, total seat capacity and available seat count.

MongoDB transactions protect operations that modify booking records and ticket inventory. This ensures that a failed booking or cancellation does not leave partially updated data.

The local MongoDB development environment uses a single-node replica set to support transactions.

## Running the Backend

Install dependencies:

```bash
npm install
```

Configure the environment variables using `.env.example` as a reference. Do not commit `.env` or expose secrets.

Start MongoDB:

```bash
docker compose up -d
```

Start the development server:

```bash
npm run dev
```

The backend runs on the configured PORT, defaulting to 5000.

## Running Tests

Run the complete backend test suite:

```bash
npm test
```

Run tests with coverage:

```bash
npm test -- --coverage
```

The test suite uses an isolated MongoDB test database.

## My AI Usage

AI tools were used as development assistants during the implementation of this project.

Areas where AI assistance was used included:
- Planning backend modules and REST API structure.
- Drafting initial Mongoose models, controllers and routes.
- Generating test cases for authentication, event management, booking and cancellation.
- Investigating errors and improving MongoDB transaction handling.
- Reviewing inventory consistency and concurrent booking scenarios.

AI-generated suggestions were reviewed and adapted during implementation. Test execution and debugging were used to identify integration issues and verify behaviour.

## Testing Documentation

See `docs/test-report.md` for the final test execution results and coverage information.

