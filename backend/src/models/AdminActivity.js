const mongoose = require("mongoose");

const adminActivitySchema = new mongoose.Schema({
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    action: {
        type: String,
        enum: ["request_received", "request_approved", "request_rejected", "request_changes_requested", "organizer_responded", "event_created", "event_updated", "event_cancelled", "event_published", "event_completed"],
        required: true
    },
    targetType: { type: String, enum: ["eventRequest", "event"], required: true },
    targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
    targetName: { type: String, required: true, trim: true, maxlength: 200 },
    detail: { type: String, trim: true, maxlength: 500, default: "" },
    createdAt: { type: Date, default: Date.now, index: true }
});

adminActivitySchema.index({ createdAt: -1 });

module.exports = mongoose.model("AdminActivity", adminActivitySchema);
