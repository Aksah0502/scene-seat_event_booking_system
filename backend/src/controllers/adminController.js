const mongoose = require("mongoose");
const Event = require("../models/Event");
const EventRequest = require("../models/EventRequest");
const AdminActivity = require("../models/AdminActivity");
const { transitionDueEvents } = require("../services/eventLifecycleService");

const pagination = (query, defaultLimit = 10) => {
    const page = Number(query.page || 1);
    const limit = Number(query.limit || defaultLimit);
    return Number.isInteger(page) && page > 0 && Number.isInteger(limit) && limit > 0 && limit <= 100
        ? { page, limit, skip: (page - 1) * limit } : null;
};

exports.getDashboard = async (req, res, next) => {
    try {
        await transitionDueEvents();
        const [requestCounts, events, recentRequests, activities] = await Promise.all([
            EventRequest.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
            Event.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
            EventRequest.find().sort({ createdAt: -1 }).limit(5).populate("submittedBy", "fullName email").lean(),
            AdminActivity.find().sort({ createdAt: -1 }).limit(8).lean()
        ]);
        const counts = rows => Object.fromEntries(rows.map(row => [row._id, row.count]));
        return res.json({ success: true, data: {
            requests: counts(requestCounts), events: counts(events), recentRequests, recentActivities: activities
        } });
    } catch (error) { next(error); }
};

exports.getAdminEvents = async (req, res, next) => {
    try {
        await transitionDueEvents();
        const page = pagination(req.query);
        if (!page) return res.status(400).json({ success: false, message: "Invalid pagination parameters." });
        const filter = {};
        if (req.query.status && req.query.status !== "all") {
            if (!["scheduled", "published", "cancelled", "completed"].includes(req.query.status)) return res.status(400).json({ success: false, message: "Invalid event status." });
            filter.status = req.query.status;
        }
        if (req.query.category) filter.category = { $regex: String(req.query.category).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
        const now = new Date();
        if (req.query.bucket === "upcoming") { filter.status = { $in: ["published", "scheduled"] }; filter.startsAt = { $gt: now }; }
        if (req.query.bucket === "ongoing") { filter.status = "published"; filter.startsAt = { $lte: now }; filter.endsAt = { $gt: now }; }
        if (req.query.bucket === "completed") filter.status = "completed";
        if (req.query.bucket === "cancelled") filter.status = "cancelled";
        if (req.query.search) {
            const term = String(req.query.search).trim();
            if (term.length > 150) return res.status(400).json({ success: false, message: "Search term is too long." });
            const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            filter.$or = [{ name: { $regex: escaped, $options: "i" } }, { eventCode: { $regex: escaped, $options: "i" } }, { venue: { $regex: escaped, $options: "i" } }];
        }
        const [events, totalEvents] = await Promise.all([
            Event.find(filter).sort({ startsAt: 1 }).skip(page.skip).limit(page.limit).populate("organizer", "fullName email").lean(),
            Event.countDocuments(filter)
        ]);
        return res.json({ success: true, data: { events, pagination: { currentPage: page.page, pageSize: page.limit, totalEvents, totalPages: Math.ceil(totalEvents / page.limit) } } });
    } catch (error) { next(error); }
};

exports.getEventReport = async (req, res, next) => {
    try {
        const match = {};
        if (req.query.status && req.query.status !== "all") {
            if (!["scheduled", "published", "cancelled", "completed"].includes(req.query.status)) return res.status(400).json({ success: false, message: "Invalid event status." });
            match.status = req.query.status;
        }
        if (req.query.category && req.query.category !== "all") match.category = String(req.query.category);
        for (const field of ["from", "to"]) {
            if (req.query[field]) {
                const date = new Date(req.query[field]);
                if (Number.isNaN(date.getTime())) return res.status(400).json({ success: false, message: `Invalid ${field} date.` });
                match.startsAt ||= {};
                match.startsAt[field === "from" ? "$gte" : "$lte"] = date;
            }
        }
        const [byCategory, byStatus, monthly] = await Promise.all([
            Event.aggregate([{ $match: match }, { $group: { _id: "$category", count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } }]),
            Event.aggregate([{ $match: match }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
            Event.aggregate([{ $match: { ...match, createdAt: { $gte: new Date(new Date().getFullYear(), 0, 1) } } }, { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }])
        ]);
        const totalEvents = byStatus.reduce((sum, row) => sum + row.count, 0);
        return res.json({ success: true, data: { byCategory, byStatus, monthly, totalEvents, filters: { status: req.query.status || "all", category: req.query.category || "all", from: req.query.from || null, to: req.query.to || null } } });
    } catch (error) { next(error); }
};

exports.cancelEvent = async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ success: false, message: "Invalid event ID." });
        const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "Cancelled by admin";
        if (reason.length > 1000) return res.status(400).json({ success: false, message: "Cancellation reason is too long." });
        const event = await Event.findById(id);
        if (!event) return res.status(404).json({ success: false, message: "Event not found." });
        if (["cancelled", "completed"].includes(event.status)) return res.status(409).json({ success: false, message: `Cannot cancel an event with status ${event.status}.` });
        event.status = "cancelled";
        event.cancellationReason = reason;
        event.cancelledBy = req.user._id;
        event.cancelledAt = new Date();
        await event.save();
        const { recordAdminActivity } = require("../services/adminActivityService");
        const { createNotification } = require("../services/notificationService");
        await Promise.all([
            recordAdminActivity({ actor: req.user._id, action: "event_cancelled", targetType: "event", targetId: event._id, targetName: event.name, detail: reason }),
            event.organizer && createNotification({ recipient: event.organizer, type: "event_cancelled", title: "Event cancelled", message: reason, event: event._id })
        ]);
        return res.json({ success: true, message: "Event cancelled.", data: { event } });
    } catch (error) { next(error); }
};
