// Print Station kirishi: har filialga alohida kalit, chek faqat o'sha filial xonasiga yuboriladi.
// Kalit paneldan (Telegram orqali tasdiqlangan /dashboard/me) olinadi. PRINT_SECRET o'zgarsa — kalitlar yangilanadi.
const crypto = require("crypto");
const { BOT_TOKEN } = require("../config");
const { getBranches } = require("./branches");

const room = (branchId) => `print:${branchId}`;

function printKey(branchId) {
    const secret = process.env.PRINT_SECRET || BOT_TOKEN;
    if (!secret) return null;
    return crypto.createHmac("sha256", secret).update(room(branchId)).digest("hex").slice(0, 32);
}

function verifyPrintKey(branchId, key) {
    if (!Object.prototype.hasOwnProperty.call(getBranches(), branchId)) return false;
    const good = printKey(branchId);
    const a = Buffer.from(String(key || ""));
    const b = Buffer.from(String(good || ""));
    return !!good && a.length === b.length && crypto.timingSafeEqual(a, b);
}

function attachPrintRooms(io) {
    io.on("connection", (socket) => {
        const { branch, key } = socket.handshake.auth || {};
        if (!branch) return; // oddiy panel ulanishi
        if (!verifyPrintKey(String(branch), key)) return socket.emit("print:denied");
        socket.join(room(branch));
        socket.emit("print:ready");
    });
}

module.exports = { printKey, verifyPrintKey, attachPrintRooms, room };
