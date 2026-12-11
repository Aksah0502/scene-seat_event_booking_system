const mongoose = require("mongoose");

const eventRequestSchema = new mongoose.Schema(
    {
        agencyName: {
            type: String,
            trim: true,
            maxlength: 150,
            default: null
        },

        contactName: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            lowercase: true,
            trim: true,
            match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        },

        phone: {
            type: String,
            required: true,
            trim: true,
            match: /^[+]?[0-9\s().-]{7,20}$/
        },

        proposedEventName: {
            type: String,
            required: true,
            trim: true
        },

        venue: {
            type: String,
            required: true,
            trim: true
        },

        expectedCapacity: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "Capacity must be a whole number"
            }
        },

        message: {
            type: String,
            required: true,
            trim: true,
            minlength: 10,
            maxlength: 2000
        },

        status: {
            type: String,
            enum: ["pending", "approved", "rejected"],
            default: "pending",
            index: true
        },

        adminNotes: {
            type: String,
            default: ""
        },

        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        reviewedAt: {
            type: Date,
            default: null
        },

        createdEvent: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Event",
            default: null
        }
    },
    {
        timestamps: true
    }
);

eventRequestSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("EventRequest", eventRequestSchema);