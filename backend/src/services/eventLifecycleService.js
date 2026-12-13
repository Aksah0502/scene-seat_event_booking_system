const Event = require("../models/Event");
const { recordAdminActivity } = require("./adminActivityService");
const { createNotification } = require("./notificationService");

async function transitionDueEvents(now = new Date()) {
    const dueToPublish = await Event.find({ status: "scheduled", publishAt: { $lte: now } })
        .select("_id name publishAt")
        .lean();
    for (const candidate of dueToPublish) {
        const event = await Event.findOneAndUpdate(
            { _id: candidate._id, status: "scheduled", publishAt: { $lte: now } },
            { $set: { status: "published" } },
            { returnDocument: "after" }
        );
        if (event) {
            try {
                await Promise.all([
                    recordAdminActivity({ action: "event_published", targetType: "event", targetId: event._id, targetName: event.name, detail: "Publication schedule reached." }),
                    event.organizer && createNotification({ recipient: event.organizer, type: "event_published", title: "Your event is now published", message: `${event.name} is now visible for ticket booking.`, event: event._id, eventRequest: event.sourceRequest })
                ]);
            } catch (error) { console.error("Unable to record scheduled publication:", error.message); }
        }
    }

    const endedEvents = await Event.find({ status: "published", endsAt: { $lte: now, $ne: null } })
        .select("_id name")
        .lean();
    for (const candidate of endedEvents) {
        const event = await Event.findOneAndUpdate(
            { _id: candidate._id, status: "published", endsAt: { $lte: now, $ne: null } },
            { $set: { status: "completed" } },
            { returnDocument: "after" }
        );
        if (event) {
            try {
                await recordAdminActivity({
                    action: "event_completed",
                    targetType: "event",
                    targetId: event._id,
                    targetName: event.name,
                    detail: "Event end time reached."
                });
            } catch (error) { console.error("Unable to record event completion:", error.message); }
        }
    }
}

module.exports = { transitionDueEvents };
