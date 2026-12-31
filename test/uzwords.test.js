// OpenAI'siz rejim: so'zli sonlar va sotuv qatorlari
const path = require("path");
const { test, eq, run } = require("./_harness");
const R = (p) => path.join(__dirname, "..", "src", p);
const { wordsToDigits } = require(R("utils/uzWords"));
const { parseSaleMessage } = require(R("utils/parseSale"));
const lines = (t) => parseSaleMessage(wordsToDigits(t)).items.map(i => [i.name.toLowerCase(), i.qty, i.price]);

test("so'zli summalar", () => {
    eq(lines("Napoleon bir yuz qirq ming so‘m."), [["napoleon", 1, 140000]]);
    eq(lines("Napoleon yuz qirq mingga sotildi"), [["napoleon", 1, 140000]]);
    eq(lines("Napoleon bir yarim million"), [["napoleon", 1, 1500000]]);
    eq(lines("Napoleon bir million ikki yuz ming"), [["napoleon", 1, 1200000]]);
    eq(lines("Napoleon 140 ming"), [["napoleon", 1, 140000]]);
    eq(lines("Tort bir yuz yigirma ming, pepsi o'n yetti ming"), [["tort", 1, 120000], ["pepsi", 1, 17000]]);
    eq(lines("Tort yuz ming pepsi o‘n yetti ming"), [["tort", 1, 100000], ["pepsi", 1, 17000]]);
});
test("miqdor", () => eq(lines("Sham ikkita besh ming"), [["sham", 2, 5000]]));
test("tort so'zi 4 emas, yolg'iz 'bir' narx emas", () => {
    eq(wordsToDigits("bir tort yuz ming"), "bir tort 100000");
    eq(lines("to‘rt yuz ming tort"), lines("400000 tort"));
});
run("UZ NUMBERS");
