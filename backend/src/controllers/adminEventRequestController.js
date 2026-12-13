const mongoose = require("mongoose");
const path = require("path");

const EventRequest = require("../models/EventRequest");
const Event = require("../models/Event");
const { uploadRoot } = require("../middleware/eventRequestUpload");

exports.downloadRequestFile = async (req, res) => {
    try {
        const { id, fileId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(fileId)) {
            return res.status(400).json({ success: false, message: "Invalid event request or file ID." });
        }
        const eventRequest = await EventRequest.findById(id);
        if (!eventRequest) return res.status(404).json({ success: false, message: "Event request not found." });

        const file = [eventRequest.poster, eventRequest.banner, ...eventRequest.additionalImages, ...eventRequest.verificationDocuments]
            .find((item) => item?._id?.toString() === fileId);
        if (!file) return res.status(404).json({ success: false, message: "Request file not found." });

        const directory = file.storageType === "private" ? "private" : "media";
        const safeFilename = path.basename(file.filename);
        return res.download(path.join(uploadRoot, "event-requests", directory, safeFilename), file.originalName);
    } catch (error) {
        return res.status(500).json({ success: false, message: "Unable to download request file." });
    }
};

const getHttpError = (statusCode, message) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

// Shared approval/rejection logic
const reviewEventRequest = async (req, res, status) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid event request ID."
            });
        }

        const adminNotes =
            typeof req.body?.adminNotes === "string"
                ? req.body.adminNotes.trim()
                : "";

        const eventRequest = await EventRequest.findOneAndUpdate(
            {
                _id: id,
                status: "pending"
            },
            {
                $set: {
                    status,
                    adminNotes,
                    reviewedBy: req.user._id,
                    reviewedAt: new Date()
                }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!eventRequest) {
            const existingRequest = await EventRequest.findById(id);

            if (!existingRequest) {
                return res.status(404).json({
                    success: false,
                    message: "Event request not found."
                });
            }

            return res.status(409).json({
                success: false,
                message: `This request has already been ${existingRequest.status}.`
            });
        }

        return res.status(200).json({
            success: true,
            message: `Event request ${status} successfully.`,
            data: {
                request: eventRequest
            }
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Unable to review event request.",
            error: error.message
        });
    }
};

exports.approveEventRequest = async (req, res) => {
    return reviewEventRequest(req, res, "approved");
};

exports.rejectEventRequest = async (req, res) => {
    return reviewEventRequest(req, res, "rejected");
};


// Create actual event from an approved request
exports.createEventFromRequest = async (req, res) => {
    const session = await mongoose.startSession();

    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid event request ID."
            });
        }

        const {
            eventCode,
            name,
            description,
            posterUrl,
            category,
            venue,
            startsAt,
            endsAt,
            ticketCategories
        } = req.body;

        const startDate = new Date(startsAt);
        const endDate = endsAt ? new Date(endsAt) : null;

        if (startDate <= new Date()) {
            return res.status(400).json({
                success: false,
                message: "Event start date must be in the future."
            });
        }

        if (endDate && endDate <= startDate) {
            return res.status(400).json({
                success: false,
                message: "Event end date must be after its start date."
            });
        }

        const categories = ticketCategories.map((item) => ({
            name: item.name.trim(),
            price: Number(Number(item.price).toFixed(2)),
            totalSeats: Number(item.totalSeats),
            availableSeats: Number(item.totalSeats)
        }));

        const totalCategorySeats = categories.reduce(
            (total, item) => total + item.totalSeats,
            0
        );

        const eventId = new mongoose.Types.ObjectId();
        let createdEvent;

        await session.withTransaction(async () => {

            // Atomically claim this approved request.
            // This prevents two admins from creating two events
            // from the same request.

            const eventRequest = await EventRequest.findOneAndUpdate(
                {
                    _id: id,
                    status: "approved",
                    createdEvent: null
                },
                {
                    $set: {
                        createdEvent: eventId
                    }
                },
                {
                    returnDocument: "after",
                    session
                }
            );

            if (!eventRequest) {
                const existingRequest = await EventRequest
                    .findById(id)
                    .session(session);

                if (!existingRequest) {
                    throw getHttpError(404, "Event request not found.");
                }

                if (existingRequest.status !== "approved") {
                    throw getHttpError(
                        409,
                        "Only approved requests can create events."
                    );
                }

                throw getHttpError(
                    409,
                    "An event has already been created from this request."
                );
            }

            // Ticket category capacity must match the submitted
            // expected capacity.

            if (totalCategorySeats !== eventRequest.expectedCapacity) {
                throw getHttpError(
                    400,
                    `Ticket category seats must total ${eventRequest.expectedCapacity}.`
                );
            }

            const eventData = {
                _id: eventId,
                eventCode,
                name: name || eventRequest.proposedEventName,
                description: description || "",
                posterUrl: posterUrl || null,
                category,
                venue: venue || eventRequest.venue,
                startsAt: startDate,
                ...(endDate && { endsAt: endDate }),
                ticketCategories: categories,
                status: "published",
                createdBy: req.user._id
            };

            const [event] = await Event.create(
                [eventData],
                { session }
            );

            createdEvent = event;
        });

        return res.status(201).json({
            success: true,
            message: "Event created successfully.",
            data: {
                event: createdEvent
            }
        });

    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message
            });
        }

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "An event with this event code already exists."
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        console.error("Create event error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to create event."
        });

    } finally {
        await session.endSession();
    }
};
