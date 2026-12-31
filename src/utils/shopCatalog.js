// src/utils/shopCatalog.js
// Ovozdan olingan matnni do'kon menyusiga moslash (AI ishlamaganda). Natija baribir tasdiqlanadi.
// Ro'yxat bazadagi haqiqiy sotuvlardan tuzilgan (scripts/sold-items.js)
const NAMES = [
    "Tort", "Tort Damashniy", "Tort Damashniy to'rtburchak", "Tort Damashniy detskiy", "Tort Bonjur", "Tort Bonjur mini",
    "Tort Bonjur rulet", "Tort Bonjur to'rtburchak", "Tort Mahroviy", "Tort Shokoladniy", "Tort Rafaelo", "Kusok tort",
    "Benazir", "Bento", "Trayfel", "Trayfel ekler", "Ekler", "Medovik", "Napoleon", "Limonchik", "Merenga", "Festashka", "Afrikanka",
    "Perojniy", "Perojniy shokoladlik", "Perojniy malinalik", "Perojniy Snickers", "Perojniy Mahroviy", "Perojniy Benazir",
    "Hotdog", "Hotdog funchozalik", "Sham", "Bijildoq", "Shapkacha", "Xlopushka", "Toper", "Bezak", "Zvachka",
    "Pepsi", "Pepsi banishli", "Fanta", "Kola", "Kola shisha", "Fanta shisha", "Pepsi mini", "Sprite", "Adrenalin", "Rockstar", "Sting",
    "Suv", "Gazsiz suv", "Gazli suv", "Daily suv", "Bonaqua", "Anor suv", "Lal anar", "Qovun suvi", "Dovcha", "Sok", "Dena", "Lipton",
    "Fuse Tea", "Kofe", "Mohito",
];
// Gapdagi, lekin nomga kirmaydigan so'zlar (to'lov turi ham)
const FILLER = new Set(["sotildi", "sotildim", "sotdim", "sotdi", "sotib", "ga", "dan", "va", "click", "klik", "naqd"]);
// Bazada va ovozda uchragan yozilishlar → bitta so'z
const ALIAS = {
    domashniy: "damashniy", domashni: "damashniy", damashni: "damashniy", "домашний": "damashniy", "торт": "tort",
    pirojnik: "perojniy", pirojniy: "perojniy", perojnik: "perojniy", perojney: "perojniy", perojni: "perojniy", pirojnikcha: "perojniy",
    cola: "kola", bonjour: "bonjur", trafel: "trayfel", trafelli: "trayfel", trufel: "trayfel", shokoladlık: "shokoladlik", shekoladniy: "shokoladniy",
    bijjildoq: "bijildoq", bijildaq: "bijildoq", bijildiq: "bijildoq", wam: "sham", wapka: "shapkacha", shapka: "shapkacha",
    xlapushka: "xlopushka", hlopushka: "xlopushka", hlapushka: "xlopushka", topper: "toper", hoddog: "hotdog",
    cofe: "kofe", coffe: "kofe", cofee: "kofe", kofi: "kofe", adrenaline: "adrenalin", snikers: "snickers",
    napaleon: "napoleon", micco: "micko", tortburchak: "to'rtburchak", pepsy: "pepsi", shishalik: "shisha",
};
const PHRASES = [["coca kola", "kola"], ["koka kola", "kola"], ["hot dog", "hotdog"], ["xod dog", "hotdog"]];

// Turkcha klaviatura harflari (ı, ò, ö) va apostroflar bir xil ko'rinishga keltiriladi
const norm = (w) => String(w).toLowerCase().replace(/ı/g, "i").replace(/[òö]/g, "o").replace(/['‘’ʻʼ`]/g, "'")
    .replace(/[^\p{L}\p{N}'№#.,-]/gu, "");
const canon = (w) => ALIAS[norm(w)] || norm(w);
const keyOf = (words) => words.map(canon).map((w) => (w === "to'rtburchak" || w === "tortburchak" ? "to'rtburchak" : w)).sort().join(" ");

const VOCAB = [...new Set(NAMES.flatMap((n) => n.split(" ").map(canon)))];
const BY_KEY = new Map(NAMES.map((n) => [keyOf(n.split(" ")), n]));
// "tort" aytilmasa ham to'liq nom: "damashniy" → "Tort Damashniy"
for (const n of NAMES) {
    if (!n.startsWith("Tort ")) continue;
    const short = keyOf(n.split(" ").slice(1));
    if (!BY_KEY.has(short)) BY_KEY.set(short, n);
}

function distance(a, b) {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        const next = [i];
        for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        row = next;
    }
    return row[b.length];
}

// Bitta harfga adashgan so'z lug'atdagi so'zga tuzatiladi ("port" → "tort")
function fixWord(word) {
    const w = canon(word);
    if (VOCAB.includes(w)) return w;
    if (w.length < 4) return word;
    const near = VOCAB.filter((v) => v.length >= 4 && distance(w, v) === 1);
    return near.length === 1 ? near[0] : word;
}

function productName(words) {
    let text = words.map(canon).filter((w) => w && !FILLER.has(w)).join(" ");
    for (const [from, to] of PHRASES) text = text.replace(from, to);
    const kept = words.filter((w) => !FILLER.has(canon(w)));
    const fixed = text.split(" ").filter(Boolean).map(fixWord);
    const full = BY_KEY.get(keyOf(fixed));
    if (full) return full;
    // Notanish nom: sotuvchi aytganidek qoladi
    const name = kept.join(" ");
    return name ? name[0].toUpperCase() + name.slice(1) : "";
}

// Har mahsulotni "nom ... narx" tartibiga keltiradi (narx oldin aytilsa ham)
function arrange(text) {
    const out = [];
    for (const segment of String(text).split(",")) {
        const tokens = segment.trim().split(/\s+/).filter(Boolean);
        const isMoney = (i) => /^\d{4,}$/.test(tokens[i]) && !/^(tel|telefon)$/i.test(tokens[i - 1] || "");
        const priceFirst = tokens.length > 0 && isMoney(0);
        let words = [], price = [];
        const flush = () => {
            const qty = [];
            for (let i = words.length - 1; i > 0; i--) if (/^(ta|dona)$/i.test(words[i]) && /^\d+$/.test(words[i - 1])) qty.unshift(...words.splice(i - 1, 2));
            const line = [productName(words), ...qty, ...price].filter(Boolean).join(" ");
            if (line) out.push(line);
            words = []; price = [];
        };
        for (let i = 0; i < tokens.length; i++) {
            if (isMoney(i)) {
                if (priceFirst && (words.length || price.length)) flush();
                price.push(tokens[i]);
                const next = norm(tokens[i + 1] || "");
                // nom oldin: narxdan keyingi so'z — yangi mahsulot
                if (!priceFirst && next && !/^\d/.test(next) && !FILLER.has(next) && !["berdi", "tel", "telefon"].includes(next)) flush();
            } else if (/^(tel|telefon|berdi)$/i.test(tokens[i])) {
                price.push(tokens[i]);
                if (tokens[i + 1]) price.push(tokens[++i]);
            } else if (/\d-\d/.test(tokens[i])) price.push(tokens[i]);
            else words.push(tokens[i]);
        }
        flush();
    }
    return out.join(", ");
}

// Bazadagi odatiy narxlar: keskin farq qilsa (ovoz adashgan bo'lishi mumkin) tasdiq so'raladi
const TYPICAL = {
    "Tort": 100000, "Tort Damashniy": 150000, "Tort Damashniy to'rtburchak": 100000, "Tort Damashniy detskiy": 150000,
    "Tort Bonjur": 130000, "Tort Bonjur mini": 90000, "Tort Bonjur rulet": 90000, "Tort Bonjur to'rtburchak": 100000,
    "Tort Mahroviy": 130000, "Tort Shokoladniy": 100000, "Tort Rafaelo": 125000, "Kusok tort": 40000, "Benazir": 170000, "Bento": 70000,
    "Trayfel": 35000, "Trayfel ekler": 15000, "Ekler": 15000, "Medovik": 18000, "Napoleon": 45000, "Limonchik": 30000, "Merenga": 20000,
    "Festashka": 13000, "Afrikanka": 20000, "Perojniy": 22000, "Perojniy shokoladlik": 20000, "Perojniy malinalik": 20000,
    "Perojniy Snickers": 20000, "Perojniy Mahroviy": 17000, "Perojniy Benazir": 20000, "Hotdog": 12000, "Hotdog funchozalik": 15000,
    "Sham": 10000, "Bijildoq": 10000, "Shapkacha": 10000, "Xlopushka": 16000, "Toper": 10000, "Bezak": 10000, "Zvachka": 1000,
    "Pepsi": 14000, "Pepsi banishli": 10000, "Fanta": 12000, "Kola": 12000, "Kola shisha": 5000, "Fanta shisha": 5000, "Pepsi mini": 5000,
    "Sprite": 9000, "Adrenalin": 16000, "Rockstar": 12000, "Sting": 7000, "Suv": 5000, "Gazsiz suv": 3500, "Gazli suv": 5000,
    "Daily suv": 5000, "Bonaqua": 5000, "Anor suv": 10000, "Lal anar": 8000, "Qovun suvi": 8000, "Dovcha": 14000, "Sok": 15000,
    "Dena": 15000, "Lipton": 12000, "Fuse Tea": 12000, "Kofe": 6000, "Mohito": 12000,
};
// Avtomatik saqlash mumkinmi: hamma nom menyuda, narx odatiyga yaqin (0.4x–2.5x), qarz va telefon yo'q
function isTrusted({ items, phone }, text) {
    // narxi aytilmagan bo'lak parserda tushib qoladi ("tort 140000, kola") — bunday holda tasdiq
    const parts = String(text).split(",").filter((s) => s.trim());
    return items.length > 0 && !phone && parts.length === items.length && parts.every((s) => /\d{3}/.test(s)) && items.every((i) => {
        const typical = TYPICAL[i.name], price = Number(i.price), qty = Number(i.qty || 1);
        const max = qty > 1 ? 1.5 : 2.5;   // 2+ dona: jami summa dona narxi deb olinib qolmasin
        return !!typical && price >= typical * 0.4 && price <= typical * max && Number(i.paid ?? price * qty) === price * qty;
    });
}

module.exports = { arrange, isTrusted };
