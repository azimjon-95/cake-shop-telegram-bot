// Chiqish (logout): kalit so'zlar uz/ru/en, tugma, sessiya tozalash, boshqa filial PIN bilan qayta kirish
process.env.OPENAI_API_KEY = "sk-test"; process.env.BOT_TOKEN = "123456789:AAH-testtokentesttokentesttoken12345";
process.env.PIN_SANG = "1111"; process.env.PIN_TODA = "2222";
const path = require("path");
const { test, eq, ok, run } = require("./_harness");
const R = (p) => path.join(__dirname, "..", "src", p);

const Worker = require(R("models/Worker"));
const workers = new Map();
Worker.updateOne = async (f, u) => { const w = workers.get(f.tgId); if (w) Object.assign(w, u.$set); return {}; };
const chain = (v) => { const t = { lean: async () => v, select: () => t, then: (r, j) => Promise.resolve(v).then(r, j) }; return t; };
Worker.findOne = (f) => chain(workers.get(f.tgId) || null);

const auth = require(R("services/auth"));
const { isLogoutText } = require(R("logic/logout"));
const { handleTopCommands, handlePasswordStep } = require(R("handlers/message/commands"));
const { mainMenuKeyboard } = require(R("keyboards"));
const { branchName } = require(R("services/branches"));

const mkBot = () => { const log = []; return { log, sendMessage: async (c, t, o) => { log.push({ t, o }); return { message_id: 1 }; } }; };
const mkMsg = (uid, text) => ({ chat: { id: uid }, from: { id: uid }, text });
let seq = 7000; const nu = () => ++seq;
const say = async (bot, uid, text) => {
    const msg = mkMsg(uid, text);
    if (await handleTopCommands(bot, msg)) return "top";
    const mode = await auth.getMode(uid);
    if (await handlePasswordStep(bot, msg, mode)) return "pwd";
    return "other";
};

test("kalit so'zlar: uz / ru / en / tugma / buyruq", () => {
    const yes = ["chiq", "Chiq", "CHIQISH", "chiqaman", "chiqib ketaman", "chiqib ket", "chiqar", "chiqarish", "men chiqaman", "endi chiqaman", "iltimos chiqish",
        "tizimdan chiqish", "akkauntdan chiqish", "chiq!", "chiq.", "🚪 Chiqish", "/logout", "/chiqish", "/exit", "/logout@totli_bot",
        "Чиқиш", "чиқаман", "выход", "Выйти", "выйти из аккаунта", "выйти из системы", "я хочу выйти", "выхожу", "разлогиниться", "логаут",
        "logout", "Log out", "sign out", "exit", "quit", "log off", "i want to logout", "please logout", "leave"];
    for (const t of yes) ok(isLogoutText(t), "chiqishi kerak: " + t);
});
test("so'z oldida/orqasida gap bo'lsa — CHIQMAYDI (sotuv, chiqim, boshqa)", () => {
    const no = ["tort 140000 chiq", "chiq tort 140000", "Tort 140000, Sham 2ta 5000", "sotuv chiq", "sotuv chiqish", "chiqim", "💸 Chiqim", "Chiqimlar hisobot",
        "chiqim 50000", "tort chiqdi", "chiqib ketdi tort", "Napoleon", "salom", "1111", "2222", "выход тортов", "exit 5000", "leave 2 tort", "/start", "/tozalash",
        "🧁 Sotish", "🔒 Kasani yopish", "", "   ", "ketma-ket", "chiqindi", "tort chiq 140000 ming"];
    for (const t of no) ok(!isLogoutText(t), "chiqmasligi kerak: " + JSON.stringify(t));
});
test("menyuda 🚪 Chiqish tugmasi bor (pastki menyu)", () => {
    const flat = mainMenuKeyboard().keyboard.flat().map(b => b.text); ok(flat.includes("🚪 Chiqish"), flat.join());
    ok(flat.includes("🧁 Sotish") && flat.includes("🔒 Kasani yopish"), "eski tugmalar saqlangan");
});
test("Sang sotuvchi kalit so'z bilan chiqadi → keyin To'da PIN bilan kiradi", async () => {
    const u = nu(), b = mkBot(); workers.set(u, { tgId: u, isActive: true, branchId: null });
    await say(b, u, "/start"); await say(b, u, "1111");
    eq([await auth.isAuthed(u), await auth.getUserBranch(u)], [true, "sang"]); eq(workers.get(u).branchId, "sang");

    eq(await say(b, u, "chiqaman"), "top");
    eq(await auth.isAuthed(u), false, "chiqdi"); eq(await auth.getMode(u), "await_password"); eq(workers.get(u).branchId, null, "Worker.branchId tozalandi");
    ok(b.log.at(-1).t.includes("tizimdan chiqdingiz") && b.log.at(-1).o.reply_markup.remove_keyboard, "menyu yashirildi");
    eq((await auth.autoLogin(u)).ok, false, "avtomatik qayta kirmaydi");

    eq(await say(b, u, "2222"), "pwd");
    eq([await auth.isAuthed(u), await auth.getUserBranch(u)], [true, "toda"]);
    ok(b.log.at(-1).t.includes(branchName("toda")), b.log.at(-1).t);
});
test("rus tilida chiqib, /start bosganda ham PIN so'raydi (avto-kirish yo'q)", async () => {
    const u = nu(), b = mkBot(); workers.set(u, { tgId: u, isActive: true, branchId: null });
    await say(b, u, "/start"); await say(b, u, "2222"); await say(b, u, "выйти из аккаунта");
    eq(await auth.isAuthed(u), false); await say(b, u, "/start");
    ok(b.log.at(-1).t.includes("PIN"), b.log.at(-1).t); eq(await auth.isAuthed(u), false);
    await say(b, u, "1111"); eq(await auth.getUserBranch(u), "sang");
});
test("tugma bilan chiqish", async () => {
    const u = nu(), b = mkBot(); await say(b, u, "/start"); await say(b, u, "1111");
    await say(b, u, "🚪 Chiqish"); eq(await auth.isAuthed(u), false);
});
test("sotuv matni oldida 'chiq' bo'lsa — chiqmaydi, sessiya saqlanadi", async () => {
    const u = nu(), b = mkBot(); await say(b, u, "/start"); await say(b, u, "1111");
    eq(await say(b, u, "tort 140000 chiq"), "other"); eq(await auth.isAuthed(u), true);
    eq(await say(b, u, "chiqim"), "other"); eq(await auth.isAuthed(u), true);
});
test("chiqishda ochiq oqimlar tozalanadi (chiqim/kirim/qarz holatlari)", async () => {
    const u = nu(), b = mkBot(); await say(b, u, "/start"); await say(b, u, "1111");
    for (const k of ["exp_state", "pur_state", "await_pay_amount", "vsale", "close_cash"]) await auth.redis.set(`${k}:${u}`, "{}", "EX", 60);
    await say(b, u, "logout");
    for (const k of ["exp_state", "pur_state", "await_pay_amount", "vsale", "close_cash"]) eq(await auth.redis.get(`${k}:${u}`), null, k);
});
test("tizimda bo'lmagan foydalanuvchi 'chiq' desa — PIN urinishi sifatida sanalmaydi", async () => {
    const u = nu(), b = mkBot(); await say(b, u, "/start");               // PIN kutilmoqda
    for (let i = 0; i < 8; i++) await say(b, u, "chiq");                  // 5 dan ko'p — bloklanmasligi kerak
    eq(await say(b, u, "1111"), "pwd"); eq(await auth.isAuthed(u), true, "PIN hali ishlaydi (bloklanmagan)");
});
test("noto'g'ri PIN himoyasi saqlangan (5 xato → blok)", async () => {
    const u = nu(), b = mkBot(); await say(b, u, "/start");
    for (let i = 0; i < 5; i++) await say(b, u, "9999");
    await say(b, u, "1111"); eq(await auth.isAuthed(u), false); ok(b.log.at(-1).t.includes("Juda ko'p"), b.log.at(-1).t);
});
test("ikki marta ketma-ket chiqish xato bermaydi", async () => {
    const u = nu(), b = mkBot(); await say(b, u, "/start"); await say(b, u, "1111");
    await say(b, u, "chiq"); await say(b, u, "chiq"); eq(await auth.isAuthed(u), false);
    await say(b, u, "1111"); eq(await auth.isAuthed(u), true);
});

run("LOGOUT");
