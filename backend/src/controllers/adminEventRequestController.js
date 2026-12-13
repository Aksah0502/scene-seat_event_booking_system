const mongoose = require("mongoose");
const path = require("path");

const EventRequest = require("../models/EventRequest");
const Event = require("../models/Event");
const { createNotification } = require("../services/notificationService");
const { recordAdminActivity } = require("../services/adminActivityService");
const { uploadRoot } = require("../middleware/eventRequestUpload");

exports.downloadRequestFile = async (req, res) => {
    try {
        const { id, fileId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(fileId)) {
            return res.status(400).json({ success: false, message: "Invalid event request or file ID." });
        }
        const eventRequest = await EventRequest.findById(id);
        if (!eventRequest) return res.status(404).json({ success: false, message: "Event request not found." });
        if (req.user.role !== "admin" && String(eventRequest.submittedBy) !== String(req.user._id)) {
            return res.status(403).json({ success: false, message: "You do not have permission to access this request file." });
        }

        const conversationFiles = (eventRequest.requestMessages || []).flatMap(message => message.files || []);
        const file = [eventRequest.poster, eventRequest.banner, ...eventRequest.additionalImages, ...eventRequest.verificationDocuments, ...conversationFiles]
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
                },
                $push: {
                    requestMessages: {
                        sender: req.user._id,
                        senderRole: "admin",
                        message: adminNotes || `Your event request was ${status}.`
                    }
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

        try {
            const action = status === "approved" ? "request_approved" : "request_rejected";
            await Promise.all([
                eventRequest.submittedBy && createNotification({
                    recipient: eventRequest.submittedBy,
                    type: "request_update",
                    title: status === "approved" ? "Event request approved" : "Event request declined",
                    message: adminNotes || `Your request for “${eventRequest.proposedEventName}” was ${status}.`,
                    eventRequest: eventRequest._id
                }),
                recordAdminActivity({
                    actor: req.user._id,
                    action,
                    targetType: "eventRequest",
                    targetId: eventRequest._id,
                    targetName: eventRequest.proposedEventName,
                    detail: adminNotes
                })
            ]);
        } catch (activityError) {
            console.error("Unable to record event request review activity:", activityError.message);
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

exports.requestEventChanges = async (req, res) => {
    try {
        const { id } = req.params;
        const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
        const requestedDocuments = Array.isArray(req.body?.requestedDocuments) ? req.body.requestedDocuments : [];
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: "Invalid event request ID." });
        }
        if (message.length < 2 || message.length > 2000 || requestedDocuments.length > 10 || requestedDocuments.some((item) => typeof item !== "string" || !item.trim() || item.length > 160)) {
            return res.status(400).json({ success: false, message: "Provide a message and valid document requests." });
        }
        const eventRequest = await EventRequest.findOneAndUpdate(
            { _id: id, status: "pending" },
            {
                $set: { status: "changes_requested", adminNotes: message, requestedDocuments: requestedDocuments.map((item) => item.trim()), reviewedBy: req.user._id, reviewedAt: new Date() },
                $push: { requestMessages: { sender: req.user._id, senderRole: "admin", message } }
            },
            { returnDocument: "after", runValidators: true }
        );
        if (!eventRequest) {
            const existing = await EventRequest.findById(id);
            if (!existing) return res.status(404).json({ success: false, message: "Event request not found." });
            return res.status(409).json({ success: false, message: `Changes can only be requested for a pending request (current status: ${existing.status}).` });
        }
        try {
            await Promise.all([
                eventRequest.submittedBy && createNotification({
                    recipient: eventRequest.submittedBy,
                    type: "request_update",
                    title: "Changes requested for your event",
                    message,
                    eventRequest: eventRequest._id
                }),
                recordAdminActivity({
                    actor: req.user._id,
                    action: "request_changes_requested",
                    targetType: "eventRequest",
                    targetId: eventRequest._id,
                    targetName: eventRequest.proposedEventName,
                    detail: message
                })
            ]);
        } catch (activityError) {
            console.error("Unable to record change request activity:", activityError.message);
        }
        return res.status(200).json({ success: true, message: "Changes requested successfully.", data: { request: eventRequest } });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Unable to request event changes.", error: error.message });
    }
};

exports.approveAndCreateEvent = async (req, res) => {
    const session = await mongoose.startSession();
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: "Invalid event request ID." });
        }
        const publishAt = req.body?.publishAt ? new Date(req.body.publishAt) : null;
        if (publishAt && Number.isNaN(publishAt.getTime())) {
            return res.status(400).json({ success: false, message: "Invalid scheduled publish date." });
        }

        let createdEvent;
        let approvedRequest;
        await session.withTransaction(async () => {
            const eventRequest = await EventRequest.findOne({ _id: id }).session(session);
            if (!eventRequest) throw getHttpError(404, "Event request not found.");
            if (!(["pending"].includes(eventRequest.status)) || eventRequest.createdEvent) {
                throw getHttpError(409, "Only a pending request without a created event can be approved and listed.");
            }
            if (!eventRequest.submittedBy || !eventRequest.startsAt || !eventRequest.ticketCategories.length || !eventRequest.poster?.url) {
                throw getHttpError(400, "This request is missing event details required for publication.");
            }
            if (eventRequest.startsAt <= new Date()) {
                throw getHttpError(400, "Event start date must be in the future.");
            }
            if (publishAt && publishAt >= eventRequest.startsAt) {
                throw getHttpError(400, "The publish date must be before the event starts.");
            }

            const categories = eventRequest.ticketCategories.map((item) => ({
                name: item.name,
                price: Number(Number(item.price).toFixed(2)),
                totalSeats: item.quantity,
                availableSeats: item.quantity,
                maxPerBooking: item.maxPerBooking,
                saleStartsAt: item.saleStartsAt,
                saleEndsAt: item.saleEndsAt
            }));
            const totalSeats = categories.reduce((total, item) => total + item.totalSeats, 0);
            if (totalSeats !== eventRequest.expectedCapacity) {
                throw getHttpError(400, "Ticket category capacity does not match the request capacity.");
            }

            const eventId = new mongoose.Types.ObjectId();
            const codeSuffix = eventId.toString().slice(-12).toUpperCase();
            const baseUrl = process.env.SERVER_URL || `${req.protocol}://${req.get("host")}`;
            const now = new Date();
            const isScheduled = publishAt && publishAt > now;
            const [event] = await Event.create([{
                _id: eventId,
                eventCode: `SS-${codeSuffix}`,
                name: eventRequest.proposedEventName,
                description: eventRequest.description || eventRequest.message,
                posterUrl: new URL(eventRequest.poster.url, baseUrl).toString(),
                category: eventRequest.category,
                venue: `${eventRequest.venueName}, ${eventRequest.city}`,
                startsAt: eventRequest.startsAt,
                endsAt: eventRequest.endsAt,
                ticketCategories: categories,
                status: isScheduled ? "scheduled" : "published",
                publishAt: publishAt,
                sourceRequest: eventRequest._id,
                organizer: eventRequest.submittedBy,
                createdBy: req.user._id
            }], { session });

            eventRequest.status = "approved";
            eventRequest.reviewedBy = req.user._id;
            eventRequest.reviewedAt = now;
            eventRequest.createdEvent = event._id;
            eventRequest.adminNotes = typeof req.body?.adminNotes === "string" ? req.body.adminNotes.trim().slice(0, 1000) : "";
            eventRequest.requestMessages.push({
                sender: req.user._id,
                senderRole: "admin",
                message: eventRequest.adminNotes || (isScheduled ? "Your event request is approved and publication is scheduled." : "Your event request is approved and published.")
            });
            await eventRequest.save({ session });

            await recordAdminActivity({ actor: req.user._id, action: "request_approved", targetType: "eventRequest", targetId: eventRequest._id, targetName: eventRequest.proposedEventName, detail: isScheduled ? `Publication scheduled for ${publishAt.toISOString()}` : "Approved and published" }, session);
            await recordAdminActivity({ actor: req.user._id, action: isScheduled ? "event_created" : "event_published", targetType: "event", targetId: event._id, targetName: event.name, detail: isScheduled ? `Scheduled for ${publishAt.toISOString()}` : "Published immediately" }, session);
            await createNotification({
                    recipient: eventRequest.submittedBy,
                    type: isScheduled ? "request_update" : "event_published",
                    title: isScheduled ? "Event request approved" : "Your event is published",
                    message: isScheduled ? `Your request was approved. The event will be published on ${publishAt.toLocaleString("en-IN")}.` : `“${event.name}” has been approved and published.`,
                    eventRequest: eventRequest._id,
                    event: event._id
                }, session);

            createdEvent = event;
            approvedRequest = eventRequest;
        });

        return res.status(201).json({
            success: true,
            message: "Event request approved and event created.",
            data: { request: approvedRequest, event: createdEvent }
        });
    } catch (error) {
        if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
        if (error.code === 11000) return res.status(409).json({ success: false, message: "An event with this event code already exists." });
        if (error.name === "ValidationError") return res.status(400).json({ success: false, message: error.message });
        console.error("Approve event request error:", error);
        return res.status(500).json({ success: false, message: "Unable to approve and create event." });
    } finally {
        await session.endSession();
    }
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
            ticketCategories,
            publishAt
        } = req.body;

        const startDate = new Date(startsAt);
        const endDate = endsAt ? new Date(endsAt) : null;
        const publishDate = publishAt ? new Date(publishAt) : null;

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

        if (publishAt && (Number.isNaN(publishDate.getTime()) || publishDate >= startDate)) {
            return res.status(400).json({ success: false, message: "Publish date must be valid and before the event starts." });
        }

        const categories = ticketCategories.map((item) => ({
            name: item.name.trim(),
            price: Number(Number(item.price).toFixed(2)),
            totalSeats: Number(item.totalSeats),
            availableSeats: Number(item.totalSeats),
            maxPerBooking: item.maxPerBooking == null ? null : Number(item.maxPerBooking),
            saleStartsAt: item.saleStartsAt || null,
            saleEndsAt: item.saleEndsAt || null
        }));

        const totalCategorySeats = categories.reduce(
            (total, item) => total + item.totalSeats,
            0
        );

        const eventId = new mongoose.Types.ObjectId();
        let createdEvent;
        let sourceRequest;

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
            sourceRequest = eventRequest;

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
                status: publishDate && publishDate > new Date() ? "scheduled" : "published",
                publishAt: publishDate,
                sourceRequest: eventRequest._id,
                organizer: eventRequest.submittedBy || null,
                createdBy: req.user._id
            };

            const [event] = await Event.create(
                [eventData],
                { session }
            );

            createdEvent = event;
        });

        try {
            if (sourceRequest?.submittedBy) await createNotification({
                recipient: sourceRequest.submittedBy,
                type: publishDate && publishDate > new Date() ? "request_update" : "event_published",
                title: "Your event was approved",
                message: publishDate && publishDate > new Date()
                    ? `Publication is scheduled for ${publishDate.toLocaleString("en-IN")}.`
                    : `“${createdEvent.name}” has been approved and published.`,
                eventRequest: sourceRequest._id,
                event: createdEvent._id
            });
            await recordAdminActivity({
                actor: req.user._id,
                action: publishDate && publishDate > new Date() ? "event_created" : "event_published",
                targetType: "event",
                targetId: createdEvent._id,
                targetName: createdEvent.name,
                detail: publishDate ? `Scheduled for ${publishDate.toISOString()}` : "Published immediately"
            });
        } catch (activityError) {
            console.error("Unable to record event creation activity:", activityError.message);
        }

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
