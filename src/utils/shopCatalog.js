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

module.exports = { arrange };
