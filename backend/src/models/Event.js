const mongoose = require("mongoose");

// Ticket categories embedded inside an event
const ticketCategorySchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        price: {
            type: Number,
            required: true,
            min: 0
        },

        totalSeats: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "Total seats must be a whole number"
            }
        },

        availableSeats: {
            type: Number,
            required: true,
            min: 0,
            validate: {
                validator: function (value) {
                    return Number.isInteger(value) &&
                        value <= this.totalSeats;
                },
                message: "Available seats must be a whole number and cannot exceed total seats"
            }
        }
    }
);

const eventSchema = new mongoose.Schema(
    {
        eventCode: {
            type: String,
            required: true,
            unique: true,
            uppercase: true,
            trim: true
        },

        maxPerBooking: { type: Number, min: 1, default: null },
        saleStartsAt: { type: Date, default: null },
        saleEndsAt: { type: Date, default: null },

        name: {
            type: String,
            required: true,
            trim: true
        },

        description: {
            type: String,
            default: ""
        },

        posterUrl: {
            type: String,
            trim: true,
            default: null,
            validate: {
                validator: function (value) {
                    if (value == null || value === "") {
                        return true;
                    }

                    try {
                        const url = new URL(value);
                        return (
                            ["http:", "https:"].includes(url.protocol) &&
                            Boolean(url.hostname)
                        );
                    } catch {
                        return false;
                    }
                },
                message: "Poster URL must be a valid HTTP or HTTPS URL."
            }
        },

        

        venue: {
            type: String,
            required: true,
            trim: true
        },

        category: {
            type: String,
            required: true,
            trim: true
        },

        startsAt: {
            type: Date,
            required: true
        },

        endsAt: {
            type: Date,
            default: null,
            validate: {
                validator: function (value) {
                    return !value || !this.startsAt ||
                        value > this.startsAt;
                },
                message: "Event end time must be after start time"
            }
        },

        ticketCategories: {
            type: [ticketCategorySchema],
            required: true,
            validate: [
                {
                    validator: categories =>
                        Array.isArray(categories) && categories.length > 0,
                    message: "At least one ticket category is required"
                },
                {
                    validator: categories => {
                        const names = categories.map(category =>
                            category.name.trim().toLowerCase()
                        );

                        return new Set(names).size === names.length;
                    },
                    message: "Ticket category names must be unique within an event"
                }
            ]
        },

        status: {
            type: String,
            enum: ["scheduled", "published", "cancelled", "completed"],
            default: "published"
        },

        publishAt: { type: Date, default: null, index: true },
        sourceRequest: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "EventRequest",
            default: null,
            index: true
        },
        organizer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
            index: true
        },
        cancellationReason: { type: String, trim: true, maxlength: 1000, default: "" },
        cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        cancelledAt: { type: Date, default: null },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    {
        timestamps: true
    }
);

// Useful indexes for event listing and filtering
eventSchema.index({ status: 1, startsAt: 1 });
eventSchema.index({ category: 1, startsAt: 1 });
eventSchema.index({ venue: 1 });

module.exports = mongoose.model("Event", eventSchema);
