
const mongoose = require("mongoose");

const Booking = require("../models/Booking");
const Event = require("../models/Event");

const createHttpError = (statusCode, message) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};


// ======================================
// GET /api/bookings/me
// CUSTOMER: View own bookings
// ======================================

exports.getMyBookings = async (req, res, next) => {
    try {
        const {
            status,
            page = 1,
            limit = 10
        } = req.query;

        const allowedStatuses = ["confirmed", "cancelled"];

        if (status && !allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking status."
            });
        }

        const currentPage = Number(page);
        const pageSize = Number(limit);

        if (
            !Number.isInteger(currentPage) ||
            !Number.isInteger(pageSize) ||
            currentPage < 1 ||
            pageSize < 1 ||
            pageSize > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination parameters."
            });
        }

        const filter = {
            customer: req.user._id
        };

        if (status) {
            filter.status = status;
        }

        const skip = (currentPage - 1) * pageSize;

        const [bookings, totalBookings] = await Promise.all([
            Booking.find(filter)
                .populate(
                    "event",
                    "eventCode name venue category startsAt endsAt status"
                )
                .sort({ bookedAt: -1 })
                .skip(skip)
                .limit(pageSize)
                .select("-__v")
                .lean(),

            Booking.countDocuments(filter)
        ]);

        return res.status(200).json({
            success: true,
            data: {
                bookings,
                pagination: {
                    currentPage,
                    pageSize,
                    totalBookings,
                    totalPages: Math.ceil(totalBookings / pageSize)
                }
            }
        });

    } catch (error) {
        next(error);
    }
};


// ======================================
// POST /api/bookings/:id/cancel
// CUSTOMER: Cancel own booking
// ======================================

exports.cancelBooking = async (req, res, next) => {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid booking ID."
        });
    }

    let session;

    try {
        session = await mongoose.startSession();

        let cancelledBooking;

        await session.withTransaction(async () => {
            const now = new Date();

            // Find only a booking belonging to this customer.
            const booking = await Booking.findOne({
                _id: id,
                customer: req.user._id
            }).session(session);

            if (!booking) {
                throw createHttpError(
                    404,
                    "Booking not found."
                );
            }

            if (booking.status !== "confirmed") {
                throw createHttpError(
                    409,
                    "This booking has already been cancelled or is not cancellable."
                );
            }

            // Verify event and cancellation deadline.
            const event = await Event.findById(
                booking.event
            ).session(session);

            if (!event) {
                throw createHttpError(
                    409,
                    "Associated event no longer exists."
                );
            }

            if (event.startsAt <= now) {
                throw createHttpError(
                    409,
                    "Booking cannot be cancelled after the event starts."
                );
            }

            // Find the original ticket category.
            const category = event.ticketCategories.id(
                booking.ticketCategoryId
            );

            if (!category) {
                throw createHttpError(
                    409,
                    "Original ticket category no longer exists. Contact support."
                );
            }

            // Protect inventory integrity.
            if (
                category.availableSeats + booking.tickets >
                category.totalSeats
            ) {
                throw createHttpError(
                    409,
                    "Ticket inventory inconsistency detected. Contact support."
                );
            }

            // Change booking status conditionally.
            // This prevents duplicate cancellation.
            const updatedBooking = await Booking.findOneAndUpdate(
                {
                    _id: booking._id,
                    customer: req.user._id,
                    status: "confirmed"
                },
                {
                    $set: {
                        status: "cancelled",
                        cancelledAt: now
                    }
                },
                {
                    session,
                    returnDocument: "after"
                }
            );

            if (!updatedBooking) {
                throw createHttpError(
                    409,
                    "Booking has already been cancelled."
                );
            }

            // Restore seats to the original category.
            const inventoryUpdate = await Event.updateOne(
                {
                    _id: event._id,
                    "ticketCategories._id": booking.ticketCategoryId
                },
                {
                    $inc: {
                        "ticketCategories.$.availableSeats": booking.tickets
                    }
                },
                { session }
            );

            if (inventoryUpdate.modifiedCount !== 1) {
                throw createHttpError(
                    409,
                    "Unable to restore ticket inventory."
                );
            }

            cancelledBooking = updatedBooking;
        });

        // Fetch the final committed record with event details.
        const bookingDetails = await Booking.findById(
            cancelledBooking._id
        )
            .populate(
                "event",
                "eventCode name venue category startsAt endsAt"
            )
            .select("-__v")
            .lean();

        return res.status(200).json({
            success: true,
            message: "Booking cancelled successfully. Tickets restored.",
            data: {
                booking: bookingDetails
            }
        });

    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message
            });
        }

        console.error("Booking cancellation error:", error);
        next(error);

    } finally {
        if (session) {
            await session.endSession();
        }
    }
};
