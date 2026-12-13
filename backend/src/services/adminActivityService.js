const AdminActivity = require("../models/AdminActivity");

async function recordAdminActivity(activity, session = null) {
    const options = session ? { session } : {};
    const [saved] = await AdminActivity.create([activity], options);
    return saved;
}

module.exports = { recordAdminActivity };
