// OpenAI'siz rejim: so'zli sonlar va sotuv qatorlari
const path = require("path");
const { test, eq, run } = require("./_harness");
const R = (p) => path.join(__dirname, "..", "src", p);
const { wordsToDigits } = require(R("utils/uzWords"));
const { arrange } = require(R("utils/shopCatalog"));
const { parseSaleMessage } = require(R("utils/parseSale"));
const lines = (t) => parseSaleMessage(arrange(wordsToDigits(t))).items.map(i => [i.name.toLowerCase(), i.qty, i.price]);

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
test("haqiqiy Avoz matnlari: narx oldin, adashgan nom, ichimlik", () => {
    const want = [["tort damashniy", 1, 150000], ["kola", 1, 15000]];
    eq(lines("Yuz ellik mingga tort damashniy sotildi, o'n besh mingga cola."), want);
    eq(lines("Yuz ellik ming ga tort domashniy sotildi, o'n besh ming ga coca cola."), want);
    eq(lines("Port domashniy yuz qirq ming, coca cola o'n besh ming."), [["tort damashniy", 1, 140000], ["kola", 1, 15000]]);
    eq(lines("yuz ming tort bonjur o'n besh ming pepsi"), [["tort bonjur", 1, 100000], ["pepsi", 1, 15000]]);
});
test("qarz, telefon, notanish nom saqlanadi", () => {
    eq(arrange("sham 2 ta 5000"), "Sham 2 ta 5000");
    eq(arrange("tort 140000 berdi 100000"), "Tort 140000 berdi 100000");
    eq(arrange("asalli 90000 tel 901234567"), "Asalli 90000 tel 901234567");
});
test("bazadagi har xil yozilishlar bitta nomga keladi", () => {
    const name = (s) => arrange(s + " 10000").replace(" 10000", "");
    for (const s of ["damashniy", "damashnıy", "domashniy", "Торт домашний", "Торт 🎂 домашний", "tort domashniy", "damashnıy clıck"]) eq(name(s), "Tort Damashniy");
    for (const s of ["pırojnık", "perojnik", "perojney", "pirojniy"]) eq(name(s), "Perojniy");
    for (const s of ["cola", "kola", "coca cola", "kola click"]) eq(name(s), "Kola");
    for (const s of ["hotdog", "hot dog", "hoddog"]) eq(name(s), "Hotdog");
    eq(name("bonjur törtburchak"), "Tort Bonjur to'rtburchak");
    eq(name("gazsız suv"), "Gazsiz suv");
    eq(name("asalli pirog"), "Asalli pirog");
});
run("UZ NUMBERS");
