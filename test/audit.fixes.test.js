// Audit tuzatishlari: sotuv matni, ikkala filial chek marshruti, ruxsatlar
process.env.BOT_TOKEN = "123456789:AAH-testtokentesttokentesttoken12345";
process.env.OPENAI_API_KEY = "sk-test";
process.env.PIN_SANG = "1111"; process.env.PIN_TODA = "2222"; process.env.ADMIN_TG_ID = "1";
const path = require("path");
const http = require("http");
const { test, eq, ok, run, sleep } = require("./_harness");
const R = (p) => path.join(__dirname, "..", "src", p);

const { parseSaleMessage } = require(R("utils/parseSale"));
const lines = (t) => parseSaleMessage(t).items.map(i => [i.name, i.qty, i.price, i.paid]);

test("sotuv matni: probelli minglar, og'irlik, kasr, №", () => {
    eq(lines("Tort Napoleon 1 500 000"), [["Tort Napoleon", 1, 1500000, 1500000]]);
    eq(lines("Tort 3 kg 250000"), [["Tort 3 kg", 1, 250000, 250000]]);
    eq(lines("Cola 0.5 9000"), [["Cola 0.5", 1, 9000, 9000]]);
    eq(lines("Pepsi 1.5 l 17000"), [["Pepsi 1.5 l", 1, 17000, 17000]]);
    eq(lines("Tort №3 250000"), [["Tort №3", 1, 250000, 250000]]);
    eq(lines("Tort 12.000"), [["Tort", 1, 12000, 12000]]);
    eq(lines("Tort 1.5 ming"), [["Tort", 1, 1500, 1500]]);
    eq(lines("Tort 1 500 ming"), [["Tort", 1, 1500000, 1500000]]);
    eq(lines("Tort 1,5 mln"), [["Tort", 1, 1500000, 1500000]]);
    eq(lines("Tort 140 ming"), [["Tort", 1, 140000, 140000]]);
});
test("sotuv matni: eski yozuvlar o'zgarmagan", () => {
    eq(lines("Tort Shekoladniy 140000, Pepsi 17000"), [["Tort Shekoladniy", 1, 140000, 140000], ["Pepsi", 1, 17000, 17000]]);
    eq(lines("Napoleon 2ta 140000"), [["Napoleon", 2, 140000, 280000]]);
    eq(lines("Tort 140000-0"), [["Tort", 1, 140000, 0]]);
    eq(parseSaleMessage("Tort 140000 tel 901234567").phone, "901234567");
});

test("chek signali: Sang va To'da faqat o'z printeriga boradi, kalitsizga bormaydi", async () => {
    const { Server } = require("socket.io");
    const { io: client } = require("socket.io-client");
    const { attachPrintRooms, printKey } = require(R("services/printAuth"));
    const { emitPrintSignal } = require(R("services/printSignal"));
    const srv = http.createServer(); const io = new Server(srv); global.io = io; attachPrintRooms(io);
    await new Promise(r => srv.listen(0, r));
    const url = `http://localhost:${srv.address().port}`;
    const got = { sang: [], toda: [], anon: [], wrong: [] };
    const open = (name, auth) => new Promise(res => {
        const s = client(url, { transports: ["websocket"], auth });
        s.on("print:receipt", d => got[name].push(d.branchId)); s.on("connect", () => res(s));
    });
    const socks = [
        await open("sang", { branch: "sang", key: printKey("sang") }),
        await open("toda", { branch: "toda", key: printKey("toda") }),
        await open("anon", {}),
        await open("wrong", { branch: "toda", key: printKey("sang") }),
    ];
    await sleep(100);
    const sale = (branchId) => ({ branchId, orderNo: "1", total: 1000, paidTotal: 1000, items: [], createdAt: new Date() });
    emitPrintSignal({ sale: sale("sang") }); emitPrintSignal({ sale: sale("toda") });
    await sleep(200);
    socks.forEach(s => s.close()); io.close(); global.io = null;
    eq(got, { sang: ["sang"], toda: ["toda"], anon: [], wrong: [] });
});

test("ruxsat: oddiy xodim boshqa xodimni boshqara olmaydi, chiqqan xodim tugma bosa olmaydi", async () => {
    const Worker = require(R("models/Worker"));
    let touched = 0;
    Worker.findById = async () => { touched++; return null; };
    Worker.updateOne = async () => ({});
    Worker.findOne = () => ({ lean: async () => null, select: () => ({ lean: async () => null }) });
    const auth = require(R("services/auth"));
    const { onCallback } = require(R("handlers/onCallback"));
    const sent = [];
    const bot = { answerCallbackQuery: async () => { }, sendMessage: async (c, t) => sent.push(t) };
    const q = (uid, data) => ({ id: "q", data, from: { id: uid }, message: { chat: { id: uid }, message_id: 1 } });
    await onCallback(bot, q(50, "del_worker:abc"));
    ok(sent.at(-1).includes("/start"), "kirmagan foydalanuvchi");
    await auth.setAuthed(50);
    await onCallback(bot, q(50, "toggle_worker:abc"));
    ok(sent.at(-1).includes("admin"), sent.at(-1)); eq(touched, 0);
    await auth.setAuthed(1);
    await onCallback(bot, q(1, "toggle_worker:abc")); eq(touched, 1, "admin o'ta oladi");
});

test("nofaol xodim PIN bilan kira olmaydi (ikkala filial)", async () => {
    const Worker = require(R("models/Worker"));
    Worker.findOne = () => ({ lean: async () => ({ isActive: false }) });
    const auth = require(R("services/auth"));
    for (const [uid, pin] of [[61, "1111"], [62, "2222"]]) {
        eq((await auth.loginByPin(uid, pin)).ok, false); eq(await auth.isAuthed(uid), false);
    }
});

test("kirim va chiqim o'chirish: har filialda o'z balansi, takrorlansa ikki marta ta'sir qilmaydi", async () => {
    const { mongoose } = require(R("db"));
    mongoose.startSession = async () => ({ withTransaction: async (fn) => fn(), endSession() { } });
    const Counter = require(R("models/Counter")), Supplier = require(R("models/Supplier"));
    const Purchase = require(R("models/Purchase")), Expense = require(R("models/Expense"));
    const bal = {}, expenses = [], purchases = [];
    Counter.findOne = (f) => ({ session: async () => ({ value: bal[f.key] || 0 }) });
    Counter.findOneAndUpdate = async (f, u) => ({ value: (bal[f.key] = (bal[f.key] || 0) + u.$inc.value) });
    const sup = { _id: "s1", name: "Firma", debt: 0, branchDebts: {}, markModified() { }, async save() { } };
    Supplier.findById = () => ({ session: async () => sup });
    Purchase.create = async ([d]) => { purchases.push(d); return [d]; };
    Expense.create = async ([d]) => { const e = { ...d, _id: "e" + expenses.length }; expenses.push(e); return [e]; };
    Expense.findById = async (id) => expenses.find(e => e._id === id && !e.gone) || null;
    Expense.findOneAndDelete = async (f) => { const e = expenses.find(x => x._id === f._id && !x.gone); if (e) e.gone = true; return e || null; };

    const { redis } = require(R("services/auth"));
    const { onPurchaseMessage } = require(R("handlers/purchaseFlow"));
    const { handleDeleteMessage } = require(R("logic/deleteFlow"));
    const { runWithBranch } = require(R("services/branches"));
    const bot = { sendMessage: async () => ({ message_id: 1 }) };
    const msg = { chat: { id: 1 }, from: { id: 1 }, text: "40000" };
    for (const [branch, key] of [["sang", "balance"], ["toda", "balance:toda"]]) {
        bal[key] = 100000;
        await redis.set("pur_state:1", JSON.stringify({ step: "paid", supplierId: "s1", totalCost: 90000 }));
        await runWithBranch(branch, () => onPurchaseMessage(bot, msg));
        eq(bal[key], 60000, branch + " balans");
        const exp = expenses.at(-1); eq(exp.branchId, branch);
        const del = () => redis.set("await_del:1", JSON.stringify({ step: "reason", type: "expense", id: exp._id }));
        await del(); await runWithBranch(branch, () => handleDeleteMessage(bot, 1, 1, "xato kiritildi"));
        await del(); await runWithBranch(branch, () => handleDeleteMessage(bot, 1, 1, "xato kiritildi"));
        eq(bal[key], 100000, branch + " bir marta qaytdi");
    }
    eq(purchases.map(p => p.branchId), ["sang", "toda"]);
    eq([sup.debt, sup.branchDebts.toda], [180000, 90000], "firma qarzi filiallar bo'yicha");
});

test("sotuv o'chirilsa guruhdagi o'sha xabar tahrirlanadi, yangi xabar ketmaydi", async () => {
    process.env.GROUP_CHAT_ID = "-100";
    const Sale = require(R("models/Sale")), Debt = require(R("models/Debt"));
    const { redis } = require(R("services/auth"));
    const { handleDeleteMessage } = require(R("logic/deleteFlow"));
    let sale;
    Sale.findById = async () => sale;
    Sale.findOneAndDelete = async () => sale;
    Debt.findOne = () => ({ session: async () => null });
    const edits = [], sends = [];
    let editFails = false;
    const bot = {
        sendMessage: async (c) => { sends.push(String(c)); return { message_id: 9 }; },
        editMessageText: async (t, o) => { if (editFails) throw new Error("x"); edits.push([t, o.chat_id, o.message_id]); },
    };
    const del = async (groupMsg) => {
        sale = { _id: "s1", orderNo: "6090", branchId: "sang", paidTotal: 0, seller: { tgName: "A" }, groupMsg };
        await redis.set("await_del:1", JSON.stringify({ step: "reason", type: "sale", id: "s1" }));
        sends.length = 0; edits.length = 0;
        await handleDeleteMessage(bot, 1, 1, "Test <b>");
    };
    const msg = { chatId: "-100", messageId: 5, text: "<b>SOTUV</b>" };
    await del(msg);
    eq(edits.length, 1); eq(edits[0].slice(1), ["-100", 5]); ok(edits[0][0].includes("<s><b>SOTUV</b></s>") && edits[0][0].includes("Test &lt;b&gt;"), edits[0][0]);
    eq(sends, ["1"], "faqat sotuvchiga javob");
    await del(undefined); eq(sends, ["1", "-100"], "eski sotuv: alohida xabar");
    editFails = true; await del(msg); eq(sends, ["1", "-100"], "tahrir bo'lmasa alohida xabar");
});

run("AUDIT TUZATISHLARI");
