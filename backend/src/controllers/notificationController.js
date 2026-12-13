const mongoose = require("mongoose");
const Notification = require("../models/Notification");

exports.getMyNotifications = async (req, res, next) => {
    try {
        const page = Number(req.query.page || 1);
        const limit = Number(req.query.limit || 20);
        if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
            return res.status(400).json({ success: false, message: "Invalid pagination parameters." });
        }
        const filter = { recipient: req.user._id };
        if (req.query.unreadOnly === "true") filter.readAt = null;
        const [notifications, totalNotifications, unreadCount] = await Promise.all([
            Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            Notification.countDocuments(filter),
            Notification.countDocuments({ recipient: req.user._id, readAt: null })
        ]);
        return res.status(200).json({
            success: true,
            data: {
                notifications,
                unreadCount,
                pagination: { currentPage: page, pageSize: limit, totalNotifications, totalPages: Math.ceil(totalNotifications / limit) }
            }
        });
    } catch (error) { next(error); }
};

exports.markNotificationRead = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid notification ID." });
        }
        const notification = await Notification.findOneAndUpdate(
            { _id: req.params.id, recipient: req.user._id },
            { $set: { readAt: new Date() } },
            { returnDocument: "after" }
        );
        if (!notification) return res.status(404).json({ success: false, message: "Notification not found." });
        return res.status(200).json({ success: true, data: { notification } });
    } catch (error) { next(error); }
};

exports.markAllNotificationsRead = async (req, res, next) => {
    try {
        const result = await Notification.updateMany(
            { recipient: req.user._id, readAt: null },
            { $set: { readAt: new Date() } }
        );
        return res.status(200).json({ success: true, data: { modifiedCount: result.modifiedCount } });
    } catch (error) { next(error); }
};
