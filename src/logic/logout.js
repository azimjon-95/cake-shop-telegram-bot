// src/logic/logout.js
// Chiqish (logout): menyudagi "🚪 Chiqish" tugmasi yoki kalit so'z (uz/ru/en).
//
// Qoida: xabar FAQAT kalit so'zdan (va oddiy to'ldiruvchi so'zlardan: "men", "endi", "iltimos"...) iborat bo'lsa chiqadi.
//        Boshqa so'z/raqam bo'lsa ("tort 140000 chiq", "chiqim 5000") — chiqmaydi, odatdagidek ishlanadi.

const { logout } = require("../services/auth");

const LOGOUT_BUTTON = "🚪 Chiqish";

// Asosiy kalit so'zlar (apostrof olib tashlangan, kichik harf)
const VERBS = new Set([
    // o'zbek (lotin)
    "chiq", "chiqish", "chiqaman", "chiqdim", "chiqamiz", "chiqmoqchiman", "chiqay", "chiqib", "chiqar", "chiqarish",
    "chiqarib", "yubor", "ket", "ketaman", "ketish", "ketdim", "logout",
    // o'zbek (kirill)
    "чиқ", "чиқиш", "чиқаман", "чиқдим", "чиқмоқчиман", "чиқай", "чиқиб", "чиқар", "чиқариш", "кет", "кетаман", "кетиш",
    // rus
    "выход", "выйти", "выхожу", "выйду", "выйдем", "выйди", "выходить", "уйти", "ухожу", "разлогиниться", "разлогин", "логаут", "логаут",
    // ingliz
    "exit", "quit", "leave", "logoff", "signout", "signoff", "logout",
]);

// Kalit so'z bilan birga kelishi mumkin bo'lgan oddiy so'zlar
const FILLERS = new Set([
    "men", "endi", "bot", "botdan", "tizim", "tizimdan", "akkaunt", "akkauntdan", "hisob", "hisobdan", "profil", "profildan",
    "kabinet", "kabinetdan", "iltimos", "pls", "plz", "ket", "ni", "dan", "ham", "yana", "kerak", "xohlayman", "hohlayman",
    "мен", "энди", "бот", "ботдан", "тизимдан", "аккаунтдан", "илтимос",
    "из", "системы", "систему", "аккаунта", "аккаунт", "бота", "бот", "я", "хочу", "мне", "нужно", "надо", "пожалуйста", "сейчас", "теперь",
    "i", "want", "to", "from", "the", "account", "system", "bot", "please", "now", "me", "my",
]);

function normalize(text) {
    let s = String(text || "").toLowerCase();
    s = s.replace(/^\/+/, "").replace(/@\w+$/, "");                 // "/logout", "/logout@mybot"
    s = s.replace(/['ʻʼ’‘`´]/g, "");                                // to'liq → toliq, chiqib ket'
    s = s.replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
    s = s.replace(/\b(log|sign)\s+(out|off)\b/g, "logout");        // "log out", "sign out"
    return s;
}

// Xabar logout buyrug'imi? (aniq moslik — oldida/orqasida boshqa gap bo'lsa false)
function isLogoutText(text) {
    const raw = String(text || "").trim();
    if (!raw || raw.length > 60) return false;
    if (raw === LOGOUT_BUTTON) return true;

    const tokens = normalize(raw).split(" ").filter(Boolean);
    if (!tokens.length || tokens.length > 6) return false;
    if (tokens.some(t => /\d/.test(t))) return false;                // raqam bor — sotuv/chiqim matni
    if (!tokens.every(t => VERBS.has(t) || FILLERS.has(t))) return false;
    return tokens.some(t => VERBS.has(t));
}

const LOGGED_OUT_TEXT =
    "🚪 <b>Siz tizimdan chiqdingiz.</b>\n\n" +
    "🔑 Qayta kirish uchun do'kon <b>PIN-kodini</b> yozing\n" +
    "(boshqa filial PIN-kodini ham yozishingiz mumkin).";

const NOT_LOGGED_IN_TEXT = "ℹ️ Siz hozir tizimda emassiz.\n\n🔑 Do'kon PIN-kodini kiriting:";

// Chiqish: sessiya, filial, rejim va ochiq oqimlar tozalanadi; PIN kutiladi
async function performLogout(bot, msg, wasAuthed) {
    const chatId = msg.chat.id;
    const userId = msg.from?.id;

    if (!wasAuthed) {
        await bot.sendMessage(chatId, NOT_LOGGED_IN_TEXT, { reply_markup: { remove_keyboard: true } });
        return true;
    }

    await logout(userId);
    await bot.sendMessage(chatId, LOGGED_OUT_TEXT, {
        parse_mode: "HTML",
        reply_markup: { remove_keyboard: true },
    });
    return true;
}

module.exports = { isLogoutText, performLogout, LOGOUT_BUTTON, _normalize: normalize };
