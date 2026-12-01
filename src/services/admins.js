// src/services/admins.js
// Admin = ADMIN_TG_ID (asosiy) + ixtiyoriy ADMIN_TG_IDS (vergul bilan, qo'shimcha adminlar).
const { ADMIN_TG_ID } = require("../config");

function list() {
    const extra = String(process.env.ADMIN_TG_IDS || "")
        .split(/[,\s]+/).map(Number).filter(n => Number.isFinite(n) && n > 0);
    const main = Number(ADMIN_TG_ID) > 0 ? [Number(ADMIN_TG_ID)] : [];
    return [...new Set([...main, ...extra])];
}

function isAdminId(id) {
    const n = Number(id);
    return Number.isFinite(n) && n > 0 && list().includes(n);
}

module.exports = { isAdminId, adminIds: list };
