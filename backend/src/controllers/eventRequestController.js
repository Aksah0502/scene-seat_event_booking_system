const mongoose = require("mongoose");
const EventRequest = require("../models/EventRequest");

// ======================================
// PUBLIC: SUBMIT EVENT REQUEST
// ======================================

const submitEventRequest = async (req, res, next) => {
    try {
        const {
            agencyName,
            contactName,
            email,
            phone,
            proposedEventName,
            venue,
            expectedCapacity,
            message
        } = req.body;

        const eventRequest = await EventRequest.create({
            agencyName,
            contactName,
            email,
            phone,
            proposedEventName,
            venue,
            expectedCapacity,
            message,
            status: "pending"
        });

        return res.status(201).json({
            success: true,
            message: "Event request submitted successfully.",
            data: {
                requestId: eventRequest._id,
                status: eventRequest.status,
                submittedAt: eventRequest.createdAt
            }
        });

    } catch (error) {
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
    getAllEventRequests,
    getEventRequestById
};