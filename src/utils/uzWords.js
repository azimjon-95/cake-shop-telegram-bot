// src/utils/uzWords.js
// So'z bilan aytilgan sonlarni raqamga aylantirish (AI ishlamaganda STT matnini o'qish uchun).
// Natija har doim foydalanuvchi tasdig'idan o'tadi.
const UNITS = { "nol": 0, "bir": 1, "ikki": 2, "uch": 3, "to'rt": 4, "besh": 5, "olti": 6, "yetti": 7, "sakkiz": 8, "to'qqiz": 9 };
const TENS = { "o'n": 10, "yigirma": 20, "o'ttiz": 30, "qirq": 40, "ellik": 50, "oltmish": 60, "yetmish": 70, "sakson": 80, "to'qson": 90 };
const SCALES = { "ming": 1000, "million": 1000000, "mln": 1000000 };
const COUNT = /^(ta|dona|kg|kilo|litr)$/;

function readWord(w) {
    if (w in UNITS) return { v: UNITS[w], rank: 1 };
    if (w in TENS) return { v: TENS[w], rank: 2 };
    if (/^\d+$/.test(w)) return { v: Number(w), rank: 3, digit: true };
    return null;
}
const scaleOf = (w) => SCALES[String(w || "").replace(/(ga|dan|lik)$/, "")];

// Bitta son iborasini i-o'rindan o'qiydi: { value, end, scaled }
function readNumber(t, i) {
    let total = 0, cur = 0, rank = 4, lastScale = Infinity, scaled = false, j = i;
    for (; j < t.length; j++) {
        const w = t[j], n = readWord(w);
        if (n) {
            if (n.rank >= rank || (n.digit && cur)) break; // ketma-ket ikki alohida son
            cur += n.v; rank = n.rank;
        } else if (w.replace(/(ga|dan|lik)$/, "") === "yuz") {
            if (cur >= 100) break;
            cur = (cur || 1) * 100; rank = 3; scaled = true;
        } else if (w === "yarim" && cur && scaleOf(t[j + 1])) {
            cur += 0.5;
        } else if (scaleOf(w)) {
            const s = scaleOf(w);
            if (s >= lastScale || (j === i && s !== 1000)) break;
            total += (cur || 1) * s; cur = 0; rank = 4; lastScale = s; scaled = true;
        } else break;
    }
    return { value: Math.round(total + cur), end: j, scaled };
}

function wordsToDigits(input) {
    const text = String(input || "")
        .replace(/[‘’ʻʼ`´]/g, "'")
        .replace(/[.!?;]+(?=\s|$)/g, ",")
        .replace(/\bso'm(ga|dan|lik)?(?![\p{L}'])/giu, " ");
    const raw = text.replace(/,(?!\d)/g, " , ").split(/\s+/).filter(Boolean);
    const low = raw.map((w) => w.toLowerCase());
    const out = [];
    for (let i = 0; i < raw.length;) {
        const counted = low[i].match(/^(bitta|ikkita|uchta|to'rtta|beshta|oltita|yettita|sakkizta|to'qqizta|o'nta)$/);
        if (counted) {
            const word = counted[1] === "bitta" ? "bir" : counted[1].slice(0, -2);
            out.push(String(UNITS[word] ?? TENS[word]), "ta"); i++; continue;
        }
        const n = readNumber(low, i);
        // Ko'paytuvchisiz yolg'iz so'z ("bir tort") narx deb o'qilmasin — faqat "ikki ta" kabi bo'lsa
        if (n.end > i && (n.scaled || COUNT.test(low[n.end] || ""))) { out.push(String(n.value)); i = n.end; continue; }
        out.push(raw[i]); i++;
    }
    return out.join(" ")
        .replace(/\s+,/g, ",").replace(/,(\s*,)+/g, ",").replace(/^[,\s]+|[,\s]+$/g, "")
        // Vergulsiz aytilgan keyingi mahsulot
        .replace(/(\d{4,}) (?=(?!ga\b|dan\b|berdi\b|tel\b|ta\b|dona\b)\p{L}{2,})/gu, "$1, ");
}

module.exports = { wordsToDigits };
