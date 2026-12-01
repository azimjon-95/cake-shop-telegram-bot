// Pin xabar: bitta "Boshqaruv paneli" tugmasi; eski 3 tugmali pin almashtiriladi
process.env.BOT_TOKEN = "123456789:AAH-testtokentesttokentesttoken12345";
process.env.OPENAI_API_KEY = "sk-test";
process.env.GROUP_CHAT_ID = "-100111";
process.env.PIN_TODA = "2222";
const path = require("path");
const { test, eq, ok, run } = require("./_harness");
const PIN_MOD = path.join(__dirname, "..", "src", "services", "pinMessage");
const loadPin = () => { delete require.cache[require.resolve(PIN_MOD)]; return require(PIN_MOD); }; // throttle holati har testda yangi
const { _internals } = loadPin();

const legacy = { message_id: 7, reply_markup: { inline_keyboard: [
    [{ text: "📊 Hisobotlar", url: "https://t.me/bot?startapp" }],
    [{ text: "🖨 Print Station — Sang", url: "https://x.app/print?branch=sang" }],
    [{ text: "🖨 Print Station — To'da", url: "https://x.app/print?branch=toda" }]] } };
const current = { message_id: 9, reply_markup: { inline_keyboard: [[{ text: "📊 Boshqaruv paneli", url: "https://t.me/bot?startapp" }]] } };

function fakeBot(pinned) {
    const calls = { sent: [], pinned: [], deleted: [] };
    return { calls,
        getMe: async () => ({ username: "totlisang_bot" }),
        getChat: async () => ({ pinned_message: pinned }),
        sendMessage: async (chat, text, opts) => { calls.sent.push({ chat, text, opts }); return { message_id: 100 + calls.sent.length }; },
        pinChatMessage: async (chat, id) => { calls.pinned.push(id); },
        deleteMessage: async (chat, id) => { calls.deleted.push(id); },
    };
}

test("shakl aniqlash", () => {
    ok(_internals.isLegacyPin(legacy)); ok(!_internals.isCurrentPin(legacy));
    ok(_internals.isCurrentPin(current)); ok(!_internals.isLegacyPin(current));
});
test("eski 3 tugmali pin → bitta tugmali yangi pin, eskisi o'chadi", async () => {
    const bot = fakeBot(legacy);
    await loadPin().ensurePinnedMiniAppLinkInGroup(bot, false);
    eq(bot.calls.sent.length, 1);
    const kb = bot.calls.sent[0].opts.reply_markup.inline_keyboard;
    eq(kb.length, 1, "faqat 1 qator"); eq(kb[0].length, 1, "faqat 1 tugma");
    eq(kb[0][0].url, "https://t.me/totlisang_bot?startapp");
    ok(!JSON.stringify(kb).includes("/print"), "Print Station pinda yo'q");
    eq(bot.calls.pinned, [101]); eq(bot.calls.deleted, [7]);
});
test("yangi pin turibdi → tegmaydi", async () => {
    const bot = fakeBot(current);
    const r = await loadPin().ensurePinnedMiniAppLinkInGroup(bot, false);
    ok(!r.skipped, "throttle emas, haqiqiy tekshiruv");
    eq(bot.calls.sent.length, 0); eq(bot.calls.deleted.length, 0);
});
run("pin xabar");
