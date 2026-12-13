const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema({
    recipient: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },
    type: {
        type: String,
        enum: ["event_request_received", "request_update", "event_published", "event_cancelled", "event_updated"],
        required: true
    },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    eventRequest: { type: mongoose.Schema.Types.ObjectId, ref: "EventRequest", default: null },
    event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", default: null },
    readAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now, index: true }
});

notificationSchema.index({ recipient: 1, readAt: 1, createdAt: -1 });

module.exports = mongoose.model("Notification", notificationSchema);
