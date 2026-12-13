
const mongoose = require("mongoose");
const Event = require("../models/Event");
const { transitionDueEvents } = require("../services/eventLifecycleService");

const escapeRegex = (value) =>
    value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parsePagination = (query) => {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 10);

    if (
        !Number.isInteger(page) ||
        !Number.isInteger(limit) ||
        page < 1 ||
        limit < 1 ||
        limit > 100
    ) {
        return null;
    }

    return {
        page,
        limit,
        skip: (page - 1) * limit
    };
};

const parseDate = (value, endOfDay = false) => {
    if (!value) return null;

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return null;
    }

    // Make a date-only endDate inclusive.
    if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        date.setUTCHours(23, 59, 59, 999);
    }

    return date;
};

const buildEventFilter = (query) => {
    const filter = {
        status: "published",
        startsAt: { $gt: new Date() },
        $or: [{ publishAt: null }, { publishAt: { $lte: new Date() } }]
    };

    const textFields = ["name", "venue", "category"];

    for (const field of textFields) {
        if (query[field] !== undefined) {
            const value = String(query[field]).trim();

            if (!value || value.length > 150) {
                return {
                    error: `Invalid ${field} filter.`
                };
            }

            filter[field] = {
                $regex: escapeRegex(value),
                $options: "i"
            };
        }
    }

    let startDate;
    let endDate;

    if (query.startDate !== undefined) {
        startDate = parseDate(query.startDate);

        if (!startDate) {
            return { error: "Invalid startDate." };
        }
    }

    if (query.endDate !== undefined) {
        endDate = parseDate(query.endDate, true);

        if (!endDate) {
            return { error: "Invalid endDate." };
        }
    }

    if (startDate && endDate && startDate > endDate) {
        return {
            error: "startDate cannot be after endDate."
        };
    }

    if (startDate) {
        filter.startsAt.$gte = startDate;
    }

    if (endDate) {
        filter.startsAt.$lte = endDate;
    }

    let minPrice;
    let maxPrice;

    if (query.minPrice !== undefined) {
        minPrice = Number(query.minPrice);

        if (
            String(query.minPrice).trim() === "" ||
            !Number.isFinite(minPrice) ||
            minPrice < 0
        ) {
            return { error: "Invalid minPrice." };
        }
    }

    if (query.maxPrice !== undefined) {
        maxPrice = Number(query.maxPrice);

        if (
            String(query.maxPrice).trim() === "" ||
            !Number.isFinite(maxPrice) ||
            maxPrice < 0
        ) {
            return { error: "Invalid maxPrice." };
        }
    }

    if (
        minPrice !== undefined &&
        maxPrice !== undefined &&
        minPrice > maxPrice
    ) {
        return {
            error: "minPrice cannot be greater than maxPrice."
        };
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
        const priceFilter = {};

        if (minPrice !== undefined) {
            priceFilter.$gte = minPrice;
        }

        if (maxPrice !== undefined) {
            priceFilter.$lte = maxPrice;
        }

        // Both bounds must match the same ticket category.
        filter.ticketCategories = {
            $elemMatch: {
                price: priceFilter
            }
        };
    }

    return { filter };
};


// GET /api/events
// List all upcoming published events.
exports.getUpcomingEvents = async (req, res, next) => {
    try {
        await transitionDueEvents();
        const pagination = parsePagination(req.query);

        if (!pagination) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination parameters."
            });
        }

        const filter = {
            status: "published",
            startsAt: { $gt: new Date() },
            $or: [{ publishAt: null }, { publishAt: { $lte: new Date() } }]
        };

        const [events, totalEvents] = await Promise.all([
            Event.find(filter)
                .sort({ startsAt: 1 })
                .skip(pagination.skip)
                .limit(pagination.limit)
                .select("-__v")
                .lean(),

            Event.countDocuments(filter)
        ]);

        return res.status(200).json({
            success: true,
            data: {
                events,
                pagination: {
                    currentPage: pagination.page,
                    pageSize: pagination.limit,
                    totalEvents,
                    totalPages: Math.ceil(
                        totalEvents / pagination.limit
                    )
                }
            }
        });

    } catch (error) {
        next(error);
    }
};


// GET /api/events/search
// Search by name, venue, category, date and ticket price.
exports.searchEvents = async (req, res, next) => {
    try {
        await transitionDueEvents();
        const pagination = parsePagination(req.query);

        if (!pagination) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination parameters."
            });
        }

        const result = buildEventFilter(req.query);

        if (result.error) {
            return res.status(400).json({
                success: false,
                message: result.error
            });
        }

        const filter = result.filter;

        const [events, totalEvents] = await Promise.all([
            Event.find(filter)
                .sort({ startsAt: 1 })
                .skip(pagination.skip)
                .limit(pagination.limit)
                .select("-__v")
                .lean(),

            Event.countDocuments(filter)
        ]);

        return res.status(200).json({
            success: true,
            data: {
                events,
                pagination: {
                    currentPage: pagination.page,
                    pageSize: pagination.limit,
                    totalEvents,
                    totalPages: Math.ceil(
                        totalEvents / pagination.limit
                    )
                }
            }
        });

    } catch (error) {
        next(error);
    }
};


// GET /api/events/:id
// Retrieve an individual published event.
exports.getEventById = async (req, res, next) => {
    try {
        await transitionDueEvents();
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid event ID."
            });
        }

        const event = await Event.findOne({
            _id: id,
            status: "published",
            $or: [{ publishAt: null }, { publishAt: { $lte: new Date() } }]
        })
            .select("-__v")
            .lean();

        if (!event) {
            return res.status(404).json({
                success: false,
                message: "Event not found."
            });
        }

        return res.status(200).json({
            success: true,
            data: { event }
        });

    } catch (error) {
        next(error);
    }
};


const Booking = require("../models/Booking");

// PUT /api/events/:id
// Admin: Update event details and ticket categories.
exports.updateEvent = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid event ID."
            });
        }

        const body = req.body || {};

        const allowedFields = [
            "eventCode",
            "name",
            "description",
            "posterUrl",
            "venue",
            "category",
            "startsAt",
            "endsAt",
            "status",
            "ticketCategories",
            "publishAt"
        ];

        const invalidFields = Object.keys(body).filter(
            key => !allowedFields.includes(key)
        );

        if (invalidFields.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Unsupported event fields.",
                fields: invalidFields
            });
        }

        if (Object.keys(body).length === 0) {
            return res.status(400).json({
                success: false,
                message: "Provide at least one field to update."
            });
        }

        const event = await Event.findById(id);

        if (!event) {
            return res.status(404).json({
                success: false,
                message: "Event not found."
            });
        }

        const simpleFields = [
            "eventCode",
            "name",
            "description",
            "posterUrl",
            "venue",
            "category",
            "status"
        ];

        for (const field of simpleFields) {
            if (Object.prototype.hasOwnProperty.call(body, field)) {
                event[field] = body[field];
            }
        }

        if (Object.prototype.hasOwnProperty.call(body, "startsAt")) {
            const startsAt = new Date(body.startsAt);

            if (
                Number.isNaN(startsAt.getTime()) ||
                startsAt <= new Date()
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Updated event start time must be in the future."
                });
            }

            event.startsAt = startsAt;
        }

        if (Object.prototype.hasOwnProperty.call(body, "endsAt")) {
            if (body.endsAt === null) {
                event.endsAt = null;
            } else {
                const endsAt = new Date(body.endsAt);

                if (Number.isNaN(endsAt.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid event end time."
                    });
                }

                event.endsAt = endsAt;
            }
        }

        if (Object.prototype.hasOwnProperty.call(body, "publishAt")) {
            const publishAt = body.publishAt === null ? null : new Date(body.publishAt);
            if (publishAt && Number.isNaN(publishAt.getTime())) return res.status(400).json({ success: false, message: "Invalid publication date." });
            if (publishAt && publishAt >= event.startsAt) return res.status(400).json({ success: false, message: "Publication must be scheduled before the event starts." });
            event.publishAt = publishAt;
            if (event.status !== "cancelled" && event.status !== "completed") event.status = publishAt && publishAt > new Date() ? "scheduled" : "published";
        }
        if (body.status === "scheduled" && (!event.publishAt || event.publishAt <= new Date())) return res.status(400).json({ success: false, message: "A scheduled event needs a future publishAt date." });
        if (body.status === "published") event.publishAt = null;

        if (event.endsAt && event.endsAt <= event.startsAt) {
            return res.status(400).json({
                success: false,
                message: "Event end time must be after start time."
            });
        }

        // Update categories without losing previously sold inventory.
        if (
            Object.prototype.hasOwnProperty.call(body, "ticketCategories")
        ) {
            const categories = body.ticketCategories;

            if (!Array.isArray(categories) || categories.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: "At least one ticket category is required."
                });
            }

            const existingCategories = event.ticketCategories;
            const seenIds = new Set();

            const updatedCategories = [];

            for (const category of categories) {
                if (
                    !category ||
                    typeof category.name !== "string" ||
                    !category.name.trim() ||
                    !Number.isFinite(Number(category.price)) ||
                    Number(category.price) < 0 ||
                    !Number.isInteger(Number(category.totalSeats)) ||
                    Number(category.totalSeats) < 1
                ) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid ticket category details."
                    });
                }

                const totalSeats = Number(category.totalSeats);
                const price = Number(Number(category.price).toFixed(2));
                const maxPerBooking = category.maxPerBooking == null ? null : Number(category.maxPerBooking);
                const saleStartsAt = category.saleStartsAt ? new Date(category.saleStartsAt) : null;
                const saleEndsAt = category.saleEndsAt ? new Date(category.saleEndsAt) : null;
                if (maxPerBooking !== null && (!Number.isInteger(maxPerBooking) || maxPerBooking < 1 || maxPerBooking > totalSeats)) return res.status(400).json({ success: false, message: "Category booking limit must be between one and its total seats." });
                if ((saleStartsAt && Number.isNaN(saleStartsAt.getTime())) || (saleEndsAt && Number.isNaN(saleEndsAt.getTime())) || (saleStartsAt && saleEndsAt && saleEndsAt <= saleStartsAt)) return res.status(400).json({ success: false, message: "Ticket sale dates must be valid and the sale end must follow its start." });

                if (category._id) {
                    const categoryId = String(category._id);

                    if (seenIds.has(categoryId)) {
                        return res.status(400).json({
                            success: false,
                            message: "Duplicate ticket category ID."
                        });
                    }

                    seenIds.add(categoryId);

                    const existing = existingCategories.id(categoryId);

                    if (!existing) {
                        return res.status(400).json({
                            success: false,
                            message: "Invalid ticket category ID."
                        });
                    }

                    const soldSeats =
                        existing.totalSeats - existing.availableSeats;

                    if (totalSeats < soldSeats) {
                        return res.status(400).json({
                            success: false,
                            message:
                                `Total seats for ${existing.name} cannot be less than ${soldSeats} already sold seats.`
                        });
                    }

                    updatedCategories.push({
                        _id: existing._id,
                        name: category.name.trim(),
                        price,
                        totalSeats,
                        availableSeats: totalSeats - soldSeats,
                        maxPerBooking: category.maxPerBooking === undefined ? existing.maxPerBooking : maxPerBooking,
                        saleStartsAt: category.saleStartsAt === undefined ? existing.saleStartsAt : saleStartsAt,
                        saleEndsAt: category.saleEndsAt === undefined ? existing.saleEndsAt : saleEndsAt
                    });

                } else {
                    updatedCategories.push({
                        name: category.name.trim(),
                        price,
                        totalSeats,
                        availableSeats: totalSeats,
                        maxPerBooking,
                        saleStartsAt,
                        saleEndsAt
                    });
                }
            }

            // A category with sold tickets cannot be removed.
            for (const existing of existingCategories) {
                const soldSeats =
                    existing.totalSeats - existing.availableSeats;

                if (
                    soldSeats > 0 &&
                    !seenIds.has(String(existing._id))
                ) {
                    return res.status(400).json({
                        success: false,
                        message:
                            `Cannot remove ${existing.name}; it has existing bookings.`
                    });
                }
            }

            event.ticketCategories = updatedCategories;
        }

        await event.save();

        try {
            const { recordAdminActivity } = require("../services/adminActivityService");
            const { createNotification } = require("../services/notificationService");
            await Promise.all([
                recordAdminActivity({ actor: req.user._id, action: "event_updated", targetType: "event", targetId: event._id, targetName: event.name }),
                event.organizer && createNotification({ recipient: event.organizer, type: "event_updated", title: "Event details updated", message: `An administrator updated ${event.name}.`, event: event._id })
            ]);
        } catch (activityError) { console.error("Unable to record event update:", activityError.message); }

        return res.status(200).json({
            success: true,
            message: "Event updated successfully.",
            data: { event }
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Event code already exists."
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        next(error);
    }
};


// DELETE /api/events/:id
// Admin: Delete an event that has no booking history.
exports.deleteEvent = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid event ID."
            });
        }

        const event = await Event.findById(id);

        if (!event) {
            return res.status(404).json({
                success: false,
                message: "Event not found."
            });
        }

        // Preserve historical booking records.
        const hasBookings = await Booking.exists({
            event: event._id
        });

        if (hasBookings) {
            return res.status(409).json({
                success: false,
                message:
                    "This event has booking history and cannot be deleted."
            });
        }

        await Event.deleteOne({ _id: event._id });

        return res.status(200).json({
            success: true,
            message: "Event deleted successfully."
        });

    } catch (error) {
        next(error);
    }
};


// POST /api/events/:id/add-seats
// Admin: Increase inventory for one ticket category.
exports.addSeatsToCategory = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { ticketCategoryId, seats } = req.body || {};

        if (!mongoose.Types.ObjectId.isValid(id)) {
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

        const seatCount = Number(seats);

        if (
            !Number.isSafeInteger(seatCount) ||
            seatCount < 1
        ) {
            return res.status(400).json({
                success: false,
                message: "Seats must be a positive whole number."
            });
        }

        // Atomic update: only the selected category is modified.
        const event = await Event.findOneAndUpdate(
            {
                _id: id,
                status: "published",
                startsAt: { $gt: new Date() },
                "ticketCategories._id": ticketCategoryId
            },
            {
                $inc: {
                    "ticketCategories.$.totalSeats": seatCount,
                    "ticketCategories.$.availableSeats": seatCount
                }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!event) {
            const existingEvent = await Event.findById(id);

            if (!existingEvent) {
                return res.status(404).json({
                    success: false,
                    message: "Event not found."
                });
            }

            if (
                existingEvent.status !== "published" ||
                existingEvent.startsAt <= new Date()
            ) {
                return res.status(409).json({
                    success: false,
                    message: "Seats can only be added to upcoming published events."
                });
            }

            return res.status(404).json({
                success: false,
                message: "Ticket category not found."
            });
        }

        const updatedCategory = event.ticketCategories.id(
            ticketCategoryId
        );

        return res.status(200).json({
            success: true,
            message: `${seatCount} seats added successfully.`,
            data: {
                eventId: event._id,
                ticketCategory: updatedCategory
            }
        });

    } catch (error) {
        next(error);
    }
};
