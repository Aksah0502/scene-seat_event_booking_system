const mongoose = require("mongoose");
const EventRequest = require("../models/EventRequest");
const {
    cleanupUploadedFiles,
    serializeUploadedFile
} = require("../middleware/eventRequestUpload");
const { notifyAdmins } = require("../services/notificationService");
const { recordAdminActivity } = require("../services/adminActivityService");

// ======================================
// AUTHENTICATED: SUBMIT EVENT REQUEST
// ======================================

const submitEventRequest = async (req, res, next) => {
    try {
        const {
            agencyName,
            phone,
            proposedEventName,
            category,
            artists: artistsText,
            description,
            language,
            ageRestriction,
            startsAt,
            endsAt,
            startTime,
            endTime,
            venueName,
            city,
            fullAddress,
            ticketCategories: categoriesText
        } = req.body;

        const errors = [];
        const parseJsonArray = (value, field) => {
            try {
                const parsed = JSON.parse(value || "[]");
                if (!Array.isArray(parsed)) throw new Error();
                return parsed;
            } catch {
                errors.push(`${field} must be a valid list.`);
                return [];
            }
        };
        const artists = parseJsonArray(artistsText, "Artists");
        const ticketCategories = parseJsonArray(categoriesText, "Ticket categories");
        const files = req.files || {};
        const contactName = req.user.fullName;
        const email = req.user.email;
        const startDate = new Date(startsAt);
        const endDate = new Date(endsAt);
        const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || "");
        const phoneDigits = String(phone || "").replace(/\D/g, "");
        const validPhone = /^[+]?[0-9\s().-]{7,20}$/.test(phone || "") && phoneDigits.length >= 7 && phoneDigits.length <= 20;

        if (!contactName || contactName.trim().length < 2 || contactName.trim().length > 100) errors.push("Contact name is required.");
        if (!validEmail) errors.push("A valid contact email is required.");
        if (!validPhone) errors.push("A valid contact phone number is required.");
        if (!proposedEventName || proposedEventName.trim().length < 2 || proposedEventName.trim().length > 150) errors.push("Event name must be between 2 and 150 characters.");
        if (!category?.trim()) errors.push("Event category is required.");
        if (artists.length === 0) errors.push("At least one artist or performer is required.");
        if (!description?.trim() || description.trim().length < 10 || description.trim().length > 500) errors.push("Event description must be between 10 and 500 characters.");
        if (!Number.isFinite(startDate.getTime()) || !Number.isFinite(endDate.getTime()) || endDate < startDate) errors.push("A valid event start and end date/time is required.");
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime || "") || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime || "")) errors.push("Valid event start and end times are required.");
        if (!venueName?.trim() || !city?.trim() || !fullAddress?.trim()) errors.push("Venue name, city and full address are required.");
        if (!files.poster?.length) errors.push("An event poster is required.");
        if (!files.verificationDocuments?.length) errors.push("At least one verification document is required.");
        if (ticketCategories.length === 0) errors.push("Add at least one ticket category.");

        const cleanCategories = ticketCategories.map((item) => ({
            name: String(item?.name || "").trim(),
            price: Number(item?.price),
            quantity: Number(item?.quantity),
            maxPerBooking: Number(item?.maxPerBooking),
            saleStartsAt: item?.saleStartsAt ? new Date(item.saleStartsAt) : null,
            saleEndsAt: item?.saleEndsAt ? new Date(item.saleEndsAt) : null
        }));
        const names = cleanCategories.map((item) => item.name.toLowerCase());
        cleanCategories.forEach((item) => {
            if (!item.name || item.name.length > 50) errors.push("Each ticket category needs a name (maximum 50 characters).");
            if (!Number.isFinite(item.price) || item.price < 0) errors.push("Ticket prices must be zero or greater.");
            if (!Number.isInteger(item.quantity) || item.quantity < 1) errors.push("Ticket quantities must be positive whole numbers.");
            if (!Number.isInteger(item.maxPerBooking) || item.maxPerBooking < 1 || item.maxPerBooking > item.quantity) errors.push("Maximum tickets per booking must be a positive number no greater than the category quantity.");
            if (item.saleStartsAt && !Number.isFinite(item.saleStartsAt.getTime())) errors.push("Ticket sale start dates must be valid.");
            if (item.saleEndsAt && !Number.isFinite(item.saleEndsAt.getTime())) errors.push("Ticket sale end dates must be valid.");
            if (item.saleStartsAt && item.saleEndsAt && item.saleEndsAt < item.saleStartsAt) errors.push("Ticket sale end dates must not precede sale start dates.");
        });
        if (new Set(names).size !== names.length) errors.push("Ticket category names must be unique.");
        if (artists.some((artist) => typeof artist !== "string" || !artist.trim())) errors.push("Artist names must be valid text.");

        if (errors.length) {
            cleanupUploadedFiles(files);
            return res.status(400).json({ success: false, message: "Please correct the event request details.", errors });
        }

        const expectedCapacity = cleanCategories.reduce((sum, item) => sum + item.quantity, 0);
        const fileData = (file, type) => serializeUploadedFile(file, type);
        const poster = fileData(files.poster[0], "public");
        const banner = fileData(files.banner?.[0], "public");
        const additionalImages = (files.additionalImages || []).map((file) => fileData(file, "public"));
        const verificationDocuments = (files.verificationDocuments || []).map((file) => fileData(file, "private"));

        const eventRequest = await EventRequest.create({
            agencyName: agencyName || null,
            contactName: contactName.trim(),
            email: email.trim().toLowerCase(),
            phone: phone.trim(),
            proposedEventName: proposedEventName.trim(),
            venue: `${venueName.trim()}, ${city.trim()}`,
            expectedCapacity,
            message: description.trim(),
            submittedBy: req.user._id,
            category: category.trim(),
            artists: artists.map((artist) => artist.trim()),
            description: description.trim(),
            language: language || "",
            ageRestriction: ageRestriction || "",
            startsAt: startDate,
            endsAt: endDate,
            startTime,
            endTime,
            venueName: venueName.trim(),
            city: city.trim(),
            fullAddress: fullAddress.trim(),
            ticketCategories: cleanCategories,
            poster,
            banner,
            additionalImages,
            verificationDocuments,
            status: "pending"
        });

        try {
            await Promise.all([
                notifyAdmins({
                    type: "event_request_received",
                    title: "New event request",
                    message: `${eventRequest.proposedEventName} was submitted by ${eventRequest.contactName}.`,
                    eventRequest: eventRequest._id
                }),
                recordAdminActivity({
                    action: "request_received",
                    targetType: "eventRequest",
                    targetId: eventRequest._id,
                    targetName: eventRequest.proposedEventName,
                    detail: eventRequest.contactName
                })
            ]);
        } catch (activityError) {
            console.error("Unable to record event request activity:", activityError.message);
        }

        return res.status(201).json({
            success: true,
            message: "Event request submitted successfully.",
            data: {
                requestId: eventRequest._id,
                status: eventRequest.status,
                submittedAt: eventRequest.createdAt,
                request: eventRequest
            }
        });

    } catch (error) {
        cleanupUploadedFiles(req.files);
        next(error);
    }
};

const getMyEventRequests = async (req, res, next) => {
    try {
        const page = Number(req.query.page || 1);
        const limit = Number(req.query.limit || 10);
        if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
            return res.status(400).json({ success: false, message: "Invalid pagination parameters." });
        }
        const filter = { submittedBy: req.user._id };
        const [requests, totalRequests] = await Promise.all([
            EventRequest.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).select("-__v").lean(),
            EventRequest.countDocuments(filter)
        ]);
        return res.status(200).json({
            success: true,
            data: {
                requests,
                pagination: { currentPage: page, pageSize: limit, totalRequests, totalPages: Math.ceil(totalRequests / limit) }
            }
        });
    } catch (error) { next(error); }
};

const respondToEventRequest = async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            cleanupUploadedFiles(req.files);
            return res.status(400).json({ success: false, message: "Invalid event request ID." });
        }
        const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
        const files = (req.files?.organizerResponseDocuments || []).map((file) => serializeUploadedFile(file, "private"));
        if (message.length < 2 || message.length > 2000) {
            cleanupUploadedFiles(req.files);
            return res.status(400).json({ success: false, message: "A response message between 2 and 2000 characters is required." });
        }
        const eventRequest = await EventRequest.findOne({ _id: id, submittedBy: req.user._id });
        if (!eventRequest) {
            cleanupUploadedFiles(req.files);
            return res.status(404).json({ success: false, message: "Event request not found." });
        }
        if (eventRequest.status !== "changes_requested") {
            cleanupUploadedFiles(req.files);
            return res.status(409).json({ success: false, message: "This event request is not waiting for an organizer response." });
        }

        eventRequest.requestMessages.push({ sender: req.user._id, senderRole: "organizer", message, files });
        eventRequest.verificationDocuments.push(...files);
        eventRequest.requestedDocuments = [];
        eventRequest.status = "pending";
        await eventRequest.save();

        try {
            await Promise.all([
                notifyAdmins({
                    type: "request_update",
                    title: "Organizer responded to a request",
                    message: `${eventRequest.proposedEventName}: ${message.slice(0, 350)}`,
                    eventRequest: eventRequest._id
                }),
                recordAdminActivity({
                    actor: req.user._id,
                    action: "organizer_responded",
                    targetType: "eventRequest",
                    targetId: eventRequest._id,
                    targetName: eventRequest.proposedEventName,
                    detail: message.slice(0, 450)
                })
            ]);
        } catch (activityError) {
            console.error("Unable to record organizer response activity:", activityError.message);
        }

        return res.status(200).json({
            success: true,
            message: "Your response was sent to the admin team.",
            data: { request: eventRequest }
        });
    } catch (error) {
        cleanupUploadedFiles(req.files);
        next(error);
    }
};


// ======================================
// ADMIN: VIEW ALL EVENT REQUESTS
// ======================================

const getAllEventRequests = async (req, res, next) => {
    try {
        const {
            status,
            page = 1,
            limit = 10
        } = req.query;

        // Validate status filter
        const allowedStatuses = [
            "pending",
            "changes_requested",
            "approved",
            "rejected"
        ];

        if (status && !allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid request status."
            });
        }

        // Validate pagination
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

        const filter = {};

        if (status) {
            filter.status = status;
        }

        const skip = (currentPage - 1) * pageSize;

        const [requests, totalRequests] = await Promise.all([
            EventRequest.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(pageSize)
                .select("-__v"),

            EventRequest.countDocuments(filter)
        ]);

        return res.status(200).json({
            success: true,
            data: {
                requests,
                pagination: {
                    currentPage,
                    pageSize,
                    totalRequests,
                    totalPages: Math.ceil(totalRequests / pageSize)
                }
            }
        });

    } catch (error) {
        next(error);
    }
};


// ======================================
// ADMIN: VIEW INDIVIDUAL REQUEST
// ======================================

const getEventRequestById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid event request ID."
            });
        }

        const eventRequest = await EventRequest.findById(id)
            .populate("reviewedBy", "fullName email")
            .populate("createdEvent", "name eventCode status")
            .select("-__v");

        if (!eventRequest) {
            return res.status(404).json({
                success: false,
                message: "Event request not found."
            });
        }

        return res.status(200).json({
            success: true,
            data: {
                request: eventRequest
            }
        });

    } catch (error) {
        next(error);
    }
};


module.exports = {
    submitEventRequest,
    getMyEventRequests,
    respondToEventRequest,
    getAllEventRequests,
    getEventRequestById
};
