const Notification = require("../models/Notification");
const User = require("../models/User");

async function createNotification(data, session = null) {
    const options = session ? { session } : {};
    const [notification] = await Notification.create([data], options);
    return notification;
}

async function notifyAdmins(data, session = null) {
    const admins = await User.find({ role: "admin" }).select("_id").session(session || null).lean();
    if (!admins.length) return [];
    const entries = admins.map(({ _id }) => ({ ...data, recipient: _id }));
    return Notification.insertMany(entries, { ...(session ? { session } : {}), ordered: false });
}

module.exports = { createNotification, notifyAdmins };
