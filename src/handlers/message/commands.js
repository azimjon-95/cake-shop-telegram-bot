const { mainMenuKeyboard, startKeyboard, webAppButtons } = require("../../keyboards");
const { WEBAPP_URL } = require("../../config");
const { isAuthed, setMode, getUserBranch, loginByPin, autoLogin, redis } = require("../../services/auth");
const { branchName, getBranches } = require("../../services/branches");
const { isAdminId } = require("../../services/admins");

const FEATURES = require("../../features");
const { isLogoutText, performLogout } = require("../../logic/logout");

const PIN_PROMPT = "🔑 Do'kon PIN-kodini kiriting:";

function readyText(branchId) {
    return `🧁 Bot tayyor.\n🏪 Filial: <b>${branchName(branchId)}</b>\nSotuvni yozishingiz yoki voice yuborishingiz mumkin.`;
}

function blockedText(ms) {
    return `⛔ Juda ko'p noto'g'ri urinish. ${Math.ceil(ms / 60000)} daqiqadan keyin qayta urinib ko'ring.`;
}

async function handleTopCommands(bot, msg) {
    const chatId = msg.chat.id;
    const userId = msg.from?.id;
    const text = String(msg.text || "").trim();

    if (text === "/tozalash") {
        await Promise.all([
            redis.del(`await_pay_amount:${userId}`),
            redis.del(`await_del:${userId}`),
            redis.del(`pur_state:${userId}`),
            redis.del(`exp_state:${userId}`),
            redis.del(`await_cashback:${userId}`),
        ]);

        await setMode(userId, "sale");
        await bot.sendMessage(
            chatId,
            "🧹 Bekor qilindi. Endi sotuvni yozishingiz yoki voice yuborishingiz mumkin.",
            { reply_markup: mainMenuKeyboard() }
        );
        return true;
    }

    // 🚪 Chiqish: tugma yoki kalit so'z (faqat so'zning o'zi bo'lsa) — uz/ru/en
    if (isLogoutText(text)) {
        return performLogout(bot, msg, await isAuthed(userId));
    }

    if (text === "/start") {
        const ok = await isAuthed(userId);
        if (ok) {
            const branch = await getUserBranch(userId);
            await setMode(userId, "sale");
            const waUrl  = WEBAPP_URL;
            const waBtns = webAppButtons(waUrl);

            await bot.sendMessage(
                chatId,
                `🧁 Bot tayyor!\n🏪 Filial: <b>${branchName(branch)}</b>`,
                { parse_mode: "HTML", reply_markup: mainMenuKeyboard() }
            );

            // WebApp va Offline tugmalari
            if (waBtns) {
                const waText = FEATURES.OFFLINE
                    ? "📱 Ilova:\n• Dashboard — real-time hisobot\n• Offline rejim — internet uzilsa ham sotuv"
                    : "📱 Boshqaruv paneli — real-time hisobot";
                await bot.sendMessage(chatId, waText, {
                    parse_mode: "HTML",
                    reply_markup: waBtns,
                });
            }
            return true;
        }

        // Oldin PIN bilan kirgan xodim — PIN so'ramasdan
        const auto = await autoLogin(userId);
        if (auto.ok) {
            await setMode(userId, "sale");
            await bot.sendMessage(chatId, readyText(auto.branch), {
                parse_mode: "HTML",
                reply_markup: mainMenuKeyboard(),
            });
            return true;
        }

        await setMode(userId, "await_password");
        await bot.sendMessage(chatId, PIN_PROMPT);
        return true;
    }

    // Telegram ID va admin holatini ko'rsatadi (ADMIN_TG_ID ni to'g'ri yozish uchun)
    if (text === "/myid") {
        await bot.sendMessage(chatId,
            `🆔 Telegram ID: <code>${userId}</code>\n👑 Admin: <b>${isAdminId(userId) ? "ha" : "yo'q"}</b>` +
            (isAdminId(userId) ? "" : "\n\nAdmin bo'lish uchun serverdagi <code>.env</code> ga <code>ADMIN_TG_ID=" + userId + "</code> yozing va botni qayta ishga tushiring."),
            { parse_mode: "HTML" });
        return true;
    }

    // Admin: filialni PIN siz almashtirish
    if (text === "/filial") {
        if (!isAdminId(userId)) return true;
        const cur = await getUserBranch(userId);
        const rows = Object.values(getBranches()).map(b => ([{
            text: (b.id === cur ? "✅ " : "") + b.name,
            callback_data: `branch_switch:${b.id}`,
        }]));
        await bot.sendMessage(chatId, `🏪 Joriy filial: <b>${branchName(cur)}</b>\nAlmashtirish:`, {
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: rows },
        });
        return true;
    }

    if (text.startsWith("/")) {
        return true;
    }

    return false;
}

async function handlePasswordStep(bot, msg, mode) {
    const chatId = msg.chat.id;
    const userId = msg.from?.id;
    const text = String(msg.text || "").trim();

    if (mode !== "await_password") return false;

    const r = await loginByPin(userId, text);
    if (r.ok) {
        await setMode(userId, "sale");
        await bot.sendMessage(chatId, readyText(r.branch), {
            parse_mode: "HTML",
            reply_markup: mainMenuKeyboard(),
        });
        return true;
    }

    if (r.blockedMs > 0) {
        await bot.sendMessage(chatId, blockedText(r.blockedMs));
        return true;
    }

    if (r.inactive) {
        await bot.sendMessage(chatId, "⛔ Sizga ruxsat yopilgan. Administratorga murojaat qiling.");
        return true;
    }

    await bot.sendMessage(chatId, "❌ PIN noto‘g‘ri. Qayta kiriting:");
    return true;
}

module.exports = { handleTopCommands, handlePasswordStep, PIN_PROMPT };