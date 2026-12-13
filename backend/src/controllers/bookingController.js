
const mongoose = require("mongoose");

const Event = require("../models/Event");
const Booking = require("../models/Booking");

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
        session = await mongoose.startSession();

        let createdBooking;

        await session.withTransaction(async () => {
            const now = new Date();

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
