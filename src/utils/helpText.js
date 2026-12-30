// src/utils/helpText.js
const FEATURES = require("../features");

function helpText() {
    return (
        `ℹ️ <b>BOT QO'LLANMASI</b>\n\n` +
        `🧁 <b>Sotish</b> — Tort Shekoladniy 140000\n` +
        `💸 <b>Chiqim</b> — kategoriya tanlash orqali\n` +
        `📦 <b>Kirim (Taminot)</b> — firma va maxsulot kiritish\n` +
        `📌 <b>Qarzlar</b> — ochiq qarzlarni ko'rish va to'lash\n` +
        `🔒 <b>Kasani yopish</b> — bugungi hisobot\n` +
        `📆 <b>Oylik hisobot</b> — oy tanlash\n` +
        (FEATURES.CASHBACK ? `🎁 <b>Kashback</b> — mijoz balansidan yechish\n` : "") +
        `🚪 <b>Chiqish</b> — tizimdan chiqish (yoki faqat <i>chiq</i> / <i>выход</i> / <i>logout</i> deb yozing); keyin boshqa filial PIN-kodi bilan kirish mumkin\n\n` +
        `👥 <b>Foydalanuvchi qo'shish</b>:\n` +
        `  Menyu → Foydalanuvchilar → ➕ Foydalanuvchi qo'shish\n` +
        `  Kontakt ulashing yoki xabarini forward qiling\n\n` +
        `⚠️ <b>Muhim:</b> Balans yetmasa chiqim qilib bo'lmaydi.`
    );
}

module.exports = { helpText };
