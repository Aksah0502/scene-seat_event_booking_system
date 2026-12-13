const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
    {
        customer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        event: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Event",
            required: true
        },

        ticketCategoryId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true
        },

        // Preserve category details at booking time
        ticketCategoryName: {
            type: String,
            required: true
        },

        tickets: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "Ticket quantity must be a whole number"
            }
        },

        seatNumbers: {
            type: [String],
            default: []
        },

        // Price snapshot at the time of booking
        unitPrice: {
            type: Number,
            required: true,
            min: 0
        },

        totalPrice: {
            type: Number,
            required: true,
            min: 0
        },

        status: {
            type: String,
            enum: ["confirmed", "cancelled"],
            default: "confirmed"
        },

        bookedAt: {
            type: Date,
            default: Date.now
        },

        cancelledAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// Customer booking history
bookingSchema.index({ customer: 1, bookedAt: -1 });

// Event-wise booking lookup
bookingSchema.index({ event: 1, ticketCategoryId: 1 });

module.exports = mongoose.model("Booking", bookingSchema);
