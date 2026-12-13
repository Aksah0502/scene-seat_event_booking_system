
const mongoose = require("mongoose");

const Event = require("../models/Event");
const Booking = require("../models/Booking");
const { transitionDueEvents } = require("../services/eventLifecycleService");

const createHttpError = (statusCode, message) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};


// POST /api/events/:id/book
// Book tickets from one specific category.
exports.bookEvent = async (req, res, next) => {
    const { id: eventId } = req.params;
    const { ticketCategoryId, tickets } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(eventId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid event ID."
        });
    }

    if (!mongoose.Types.ObjectId.isValid(ticketCategoryId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid ticket category ID."
        });
    }

    const ticketCount = Number(tickets);

    if (
        !Number.isSafeInteger(ticketCount) ||
        ticketCount < 1
    ) {
        return res.status(400).json({
            success: false,
            message: "Ticket quantity must be a positive whole number."
        });
    }

    let session;

    try {
        await transitionDueEvents();
        session = await mongoose.startSession();

        let createdBooking;

        await session.withTransaction(async () => {
            const now = new Date();

            // Enforce the per-customer event limit across all ticket categories.
            // Cancelled bookings do not count toward the active ticket limit.
            const existingTicketTotals = await Booking.aggregate([
                {
                    $match: {
                        customer: req.user._id,
                        event: new mongoose.Types.ObjectId(eventId),
                        status: "confirmed"
                    }
                },
                {
                    $group: {
                        _id: null,
                        tickets: { $sum: "$tickets" }
                    }
                }
            ]).session(session);

            const ticketsAlreadyBooked = existingTicketTotals[0]?.tickets || 0;
            const maxTicketsPerCustomerPerEvent = 5;

            if (ticketsAlreadyBooked + ticketCount > maxTicketsPerCustomerPerEvent) {
                throw createHttpError(
                    409,
                    `You can book up to ${maxTicketsPerCustomerPerEvent} tickets per event. You already have ${ticketsAlreadyBooked} confirmed ticket(s).`
                );
            }

            const eventSnapshot = await Event.findById(eventId).session(session);
            if (!eventSnapshot) throw createHttpError(404, "Event not found.");
            const selectedCategory = eventSnapshot.ticketCategories.id(ticketCategoryId);
            if (!selectedCategory) throw createHttpError(404, "Ticket category not found.");
            if (selectedCategory.saleStartsAt && selectedCategory.saleStartsAt > now) throw createHttpError(409, "Ticket sales have not started for this category.");
            if (selectedCategory.saleEndsAt && selectedCategory.saleEndsAt <= now) throw createHttpError(409, "Ticket sales have ended for this category.");
            if (selectedCategory.maxPerBooking && ticketCount > selectedCategory.maxPerBooking) throw createHttpError(409, `You can book up to ${selectedCategory.maxPerBooking} ticket(s) in this category per booking.`);

            // Atomic inventory deduction.
            // The update succeeds only when enough seats are available.
            const updatedEvent = await Event.findOneAndUpdate(
                {
                    _id: eventId,
                    status: "published",
                    startsAt: { $gt: now },
                    ticketCategories: {
                        $elemMatch: {
                            _id: ticketCategoryId,
                            availableSeats: { $gte: ticketCount }
                        }
                    }
                },
                {
                    $inc: {
                        "ticketCategories.$.availableSeats": -ticketCount
                    }
                },
                {
                    session,
                    returnDocument: "after",
                    runValidators: true
                }
            );

            if (!updatedEvent) {
                const existingEvent = await Event.findById(eventId)
                    .session(session);

                if (!existingEvent) {
                    throw createHttpError(404, "Event not found.");
                }

                if (existingEvent.status !== "published") {
                    throw createHttpError(
                        409,
                        "This event is not available for booking."
                    );
                }

                if (existingEvent.startsAt <= now) {
                    throw createHttpError(
                        409,
                        "This event has already started."
                    );
                }

                const category = existingEvent.ticketCategories.id(
                    ticketCategoryId
                );

                if (!category) {
                    throw createHttpError(
                        404,
                        "Ticket category not found."
                    );
                }

                if (category.availableSeats < ticketCount) {
                    throw createHttpError(
                        409,
                        "Insufficient tickets available in this category."
                    );
                }

                throw createHttpError(
                    409,
                    "Unable to reserve the requested tickets. Please retry."
                );
            }

            const category = updatedEvent.ticketCategories.id(
                ticketCategoryId
            );

            const confirmedCategoryBookings = await Booking.find({
                event: updatedEvent._id,
                ticketCategoryId: category._id,
                status: "confirmed"
            })
                .select("tickets seatNumbers")
                .session(session);

            const usedSeatNumbers = new Set();
            const seatPrefix = category.name
                .toUpperCase()
                .replace(/[^A-Z0-9]+/g, "-")
                .replace(/^-|-$/g, "")
                .slice(0, 12) || "SEAT";
            let nextSeatNumber = 1;
            const allocateSeatNumber = () => {
                let seatNumber;
                do {
                    seatNumber = `${seatPrefix}-${String(nextSeatNumber).padStart(4, "0")}`;
                    nextSeatNumber += 1;
                } while (usedSeatNumbers.has(seatNumber));
                usedSeatNumbers.add(seatNumber);
                return seatNumber;
            };

            for (const existingBooking of confirmedCategoryBookings) {
                const assignedSeats = existingBooking.seatNumbers || [];
                assignedSeats.forEach((seatNumber) => usedSeatNumbers.add(seatNumber));
                const unassignedTickets = Math.max(0, existingBooking.tickets - assignedSeats.length);
                for (let index = 0; index < unassignedTickets; index += 1) {
                    allocateSeatNumber();
                }
            }

            const seatNumbers = Array.from(
                { length: ticketCount },
                () => allocateSeatNumber()
            );

            const unitPrice = category.price;
            const totalPrice = Number(
                (unitPrice * ticketCount).toFixed(2)
            );

            // Create the booking in the same transaction.
            const [booking] = await Booking.create(
                [
                    {
                        customer: req.user._id,
                        event: updatedEvent._id,
                        ticketCategoryId: category._id,
                        ticketCategoryName: category.name,
                        tickets: ticketCount,
                        seatNumbers,
                        unitPrice,
                        totalPrice,
                        status: "confirmed",
                        bookedAt: now
                    }
                ],
                { session }
            );

            createdBooking = booking;
        });

        return res.status(201).json({
            success: true,
            message: "Tickets booked successfully.",
            data: {
                booking: createdBooking
            }
        });

    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        console.error("Booking error:", error);
        next(error);

    } finally {
        if (session) {
            await session.endSession();
        }
    }
};
