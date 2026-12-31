// src/utils/shopCatalog.js
// Ovozdan olingan matnni do'kon menyusiga moslash (AI ishlamaganda). Natija baribir tasdiqlanadi.
const { SALE_TEMPLATE_ITEMS } = require("../logic/saleDraft");

const FILLER = new Set(["sotildi", "sotildim", "sotdim", "sotdi", "sotib", "ga", "dan", "va"]);
// Sotuvchilar aytadigan variantlar
const ALIAS = { domashniy: "damashniy", domashni: "damashniy", damashni: "damashniy", shokoladniy: "shekoladniy",
    pirojniy: "perojniy", napaleon: "napoleon", kofi: "kofe", cofe: "kofe", kola: "cola", pepsy: "pepsi" };

const norm = (w) => String(w).toLowerCase().replace(/['‘’ʻʼ`]/g, "'");
const NAMES = Object.values(SALE_TEMPLATE_ITEMS).flat().map((x) => x.name);
const VOCAB = [...new Set([...NAMES.flatMap((n) => norm(n).split(" ")), "napoleon"])];

function distance(a, b) {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        const next = [i];
        for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        row = next;
    }
    return row[b.length];
}

// Bitta harfga adashgan so'z menyudagi so'zga tuzatiladi ("port" → "tort")
function fixWord(word) {
    const w = ALIAS[norm(word)] || norm(word);
    if (VOCAB.includes(w)) return w;
    if (w.length < 4) return word;
    const near = VOCAB.filter((v) => v.length >= 4 && distance(w, v) === 1);
    return near.length === 1 ? near[0] : word;
}

function productName(words) {
    const fixed = words.filter((w) => !FILLER.has(norm(w))).map(fixWord);
    const key = fixed.map(norm).sort().join(" ");
    const full = key === "cola" ? "Coca Cola" : NAMES.find((n) => norm(n).split(" ").sort().join(" ") === key);
    const name = full || fixed.join(" ");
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
