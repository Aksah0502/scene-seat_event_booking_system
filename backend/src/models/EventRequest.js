const mongoose = require("mongoose");

const ticketCategorySchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, maxlength: 50 },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    maxPerBooking: { type: Number, required: true, min: 1 },
    saleStartsAt: { type: Date, default: null },
    saleEndsAt: { type: Date, default: null }
}, { _id: true });

const uploadedFileSchema = new mongoose.Schema({
    filename: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    storageType: { type: String, enum: ["public", "private"], required: true },
    url: { type: String, default: null }
}, { _id: true });

const requestMessageSchema = new mongoose.Schema({
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    senderRole: { type: String, enum: ["admin", "organizer"], required: true },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    files: { type: [uploadedFileSchema], default: [] },
    createdAt: { type: Date, default: Date.now }
}, { _id: true });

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

        submittedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
            index: true
        },

        category: { type: String, trim: true, default: "" },
        artists: { type: [String], default: [] },
        description: { type: String, trim: true, maxlength: 500, default: "" },
        language: { type: String, default: "" },
        ageRestriction: { type: String, default: "" },
        startsAt: { type: Date, default: null },
        endsAt: { type: Date, default: null },
        startTime: { type: String, default: "" },
        endTime: { type: String, default: "" },
        venueName: { type: String, trim: true, default: "" },
        city: { type: String, trim: true, default: "" },
        fullAddress: { type: String, trim: true, default: "" },
        ticketCategories: { type: [ticketCategorySchema], default: [] },
        poster: { type: uploadedFileSchema, default: null },
        banner: { type: uploadedFileSchema, default: null },
        additionalImages: { type: [uploadedFileSchema], default: [] },
        verificationDocuments: { type: [uploadedFileSchema], default: [] },
        requestMessages: { type: [requestMessageSchema], default: [] },
        requestedDocuments: { type: [String], default: [] },

        status: {
            type: String,
            enum: ["pending", "changes_requested", "approved", "rejected"],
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
