// src/services/dashboardCompare.js
// Filiallar raqobati: bugungi savdo kartalari + davr bo'yicha kirim/chiqim/o'sish (line chart uchun).
// Hammasi bir nechta parallel aggregate bilan — ketma-ket so'rovlar yo'q. Qisqa kesh (8s) bor.

const moment = require("moment-timezone");
const Sale = require("../models/Sale");
const Expense = require("../models/Expense");
const Debt = require("../models/Debt");
const { TZ } = require("../config");
const { getBranch, getBranches, branchIds, ALL, DEFAULT_BRANCH } = require("./branches");
const { balanceFor, supplierDebtSum } = require("./branchData");

const ZONE = () => TZ || "Asia/Tashkent";
const CACHE_TTL_MS = 8000;
const _cache = new Map(); // key -> { at, data }

const BR = { $ifNull: ["$branchId", DEFAULT_BRANCH] }; // eski hujjatlar (branchId yo'q) = sang

function clearCompareCache() { _cache.clear(); }

function pctChange(cur, prev) {
    cur = Number(cur || 0); prev = Number(prev || 0);
    if (prev <= 0) return cur > 0 ? null : 0; // null = "yangi" (oldin 0 edi)
    return Math.round(((cur - prev) / prev) * 1000) / 10;
}

// Davr uzunligiga qarab bucket: 1 kungacha — soat, 92 kungacha — kun, undan ko'p — oy
function pickGranularity(from, to) {
    const days = (to - from) / 86400000;
    if (days <= 1.01) return "hour";
    if (days <= 92) return "day";
    return "month";
}
const FMT = { hour: "%H", day: "%Y-%m-%d", month: "%Y-%m" };
const MOM = { hour: "HH", day: "YYYY-MM-DD", month: "YYYY-MM" };

function buildLabels(from, to, gran) {
    const z = ZONE();
    const out = [];
    const unit = gran === "hour" ? "hour" : gran === "day" ? "day" : "month";
    const m = moment(from).tz(z).startOf(unit);
    const end = moment(to).tz(z);
    const cap = gran === "hour" ? 24 : 400;
    while (m.isSameOrBefore(end) && out.length < cap) {
        out.push({ key: m.format(MOM[gran]), start: m.valueOf() });
        m.add(1, unit);
    }
    return out;
}

// from/to — Date. allowedIds — ko'rsatiladigan filiallar. Natija JSON-tayyor.
async function compute({ from, to, allowedIds }) {
    const z = ZONE();
    const now = Date.now();
    const effTo = Math.min(to.getTime(), now);
    const len = Math.max(0, effTo - from.getTime());
    const prevTo = new Date(from.getTime() - 1);
    const prevFrom = new Date(from.getTime() - len - 1);
    const gran = pickGranularity(from, to);

    // Bugun / kecha (shu vaqtgacha) chegaralari
    const todayStart = moment().tz(z).startOf("day");
    const yStart = todayStart.clone().subtract(1, "day");
    const yNow = moment().tz(z).subtract(1, "day");

    const baseMatch = (a, b) => ({ createdAt: { $gte: a, $lte: b } });
    const brMatch = (m) => ({ $expr: { $in: [BR, allowedIds] }, ...m }); // legacy (branchId yo'q) ni ham tutadi

    const bucket = { $dateToString: { format: FMT[gran], date: "$createdAt", timezone: z } };
    const isPrev = { $cond: [{ $lt: ["$createdAt", from] }, 1, 0] };

    const tStart = todayStart.toDate(), tEnd = todayStart.clone().endOf("day").toDate();
    const inToday = { $and: [{ $gte: ["$createdAt", tStart] }, { $lte: ["$createdAt", tEnd] }] };
    const inYSame = { $and: [{ $gte: ["$createdAt", yStart.toDate()] }, { $lte: ["$createdAt", yNow.toDate()] }] };

    const [saleRows, expRows, saleToday, expToday, topRows, debtRows, balances, supDebts] = await Promise.all([
        // Davr (+ oldingi davr) bo'yicha sotuvlar
        Sale.aggregate([
            { $match: brMatch(baseMatch(prevFrom, to)) },
            { $group: { _id: { b: BR, k: bucket, p: isPrev }, paid: { $sum: "$paidTotal" }, sold: { $sum: "$total" }, debt: { $sum: "$debtTotal" }, n: { $sum: 1 } } },
        ]),
        Expense.aggregate([
            { $match: brMatch(baseMatch(prevFrom, to)) },
            { $group: { _id: { b: BR, k: bucket, p: isPrev }, sum: { $sum: "$amount" }, n: { $sum: 1 } } },
        ]),
        // Bugungi karta: bugun va kecha (shu soatgacha)
        Sale.aggregate([
            { $match: brMatch(baseMatch(yStart.toDate(), tEnd)) },
            { $group: {
                _id: BR,
                sold: { $sum: { $cond: [inToday, "$total", 0] } },
                paid: { $sum: { $cond: [inToday, "$paidTotal", 0] } },
                n: { $sum: { $cond: [inToday, 1, 0] } },
                ySold: { $sum: { $cond: [inYSame, "$total", 0] } },
                yN: { $sum: { $cond: [inYSame, 1, 0] } },
            } },
        ]),
        Expense.aggregate([
            { $match: brMatch(baseMatch(yStart.toDate(), tEnd)) },
            { $group: {
                _id: BR,
                sum: { $sum: { $cond: [inToday, "$amount", 0] } },
                ySum: { $sum: { $cond: [inYSame, "$amount", 0] } },
            } },
        ]),
        // Eng ko'p sotilgan mahsulotlar (joriy davr)
        Sale.aggregate([
            { $match: brMatch(baseMatch(from, to)) },
            { $unwind: "$items" },
            { $group: { _id: { b: BR, name: "$items.name" }, qty: { $sum: "$items.qty" }, sum: { $sum: { $multiply: ["$items.qty", "$items.price"] } } } },
            { $sort: { sum: -1 } },
            { $limit: 60 },
        ]),
        Debt.aggregate([
            { $match: { isClosed: false, kind: "customer", ...{ $expr: { $in: [BR, allowedIds] } } } },
            { $group: { _id: BR, sum: { $sum: "$remainingDebt" } } },
        ]),
        Promise.all(allowedIds.map(id => balanceFor(id))),
        Promise.all(allowedIds.map(id => supplierDebtSum(id))),
    ]);

    const labels = buildLabels(from, to, gran);
    const idx = new Map(labels.map((l, i) => [l.key, i]));
    const zeros = () => labels.map(() => 0);

    const out = {};
    allowedIds.forEach((id, i) => {
        const b = getBranch(id) || {};
        out[id] = {
            id, name: b.name || id, short: b.short || id,
            income: zeros(), expense: zeros(), count: zeros(),
            totals: { paid: 0, sold: 0, debt: 0, expense: 0, count: 0, expCount: 0 },
            prev: { paid: 0, sold: 0, expense: 0, count: 0 },
            today: { sold: 0, paid: 0, count: 0, expense: 0, ySold: 0, yCount: 0, yExpense: 0 },
            balance: balances[i] || 0, supplierDebt: supDebts[i] || 0, customerDebt: 0,
            top: [],
        };
    });

    for (const r of saleRows) {
        const o = out[r._id.b]; if (!o) continue;
        if (r._id.p) { o.prev.paid += r.paid; o.prev.sold += r.sold; o.prev.count += r.n; continue; }
        const i = idx.get(r._id.k); if (i === undefined) continue;
        o.income[i] += r.paid; o.count[i] += r.n;
        o.totals.paid += r.paid; o.totals.sold += r.sold; o.totals.debt += r.debt; o.totals.count += r.n;
    }
    for (const r of expRows) {
        const o = out[r._id.b]; if (!o) continue;
        if (r._id.p) { o.prev.expense += r.sum; continue; }
        const i = idx.get(r._id.k); if (i === undefined) continue;
        o.expense[i] += r.sum; o.totals.expense += r.sum; o.totals.expCount += r.n;
    }
    for (const r of saleToday) {
        const o = out[r._id]; if (!o) continue;
        Object.assign(o.today, { sold: r.sold, paid: r.paid, count: r.n, ySold: r.ySold, yCount: r.yN });
    }
    for (const r of expToday) {
        const o = out[r._id]; if (!o) continue;
        o.today.expense = r.sum; o.today.yExpense = r.ySum;
    }
    for (const r of debtRows) { const o = out[r._id]; if (o) o.customerDebt = r.sum; }
    for (const r of topRows) {
        const o = out[r._id.b]; if (!o || o.top.length >= 5) continue;
        o.top.push({ name: r._id.name, qty: r.qty, sum: r.sum });
    }

    // Kelajakdagi bucketlar chiziqni buzmasin (null → grafik shu yerda to'xtaydi)
    const futureFrom = labels.findIndex(l => l.start > now);
    const list = allowedIds.map(id => {
        const o = out[id];
        if (futureFrom >= 0) {
            for (let i = futureFrom; i < labels.length; i++) { o.income[i] = null; o.expense[i] = null; o.count[i] = null; }
        }
        const t = o.totals;
        o.totals.net = t.paid - t.expense;
        o.totals.avg = t.count ? Math.round(t.paid / t.count) : 0;
        o.growth = {
            paid: pctChange(t.paid, o.prev.paid),
            expense: pctChange(t.expense, o.prev.expense),
            net: pctChange(t.paid - t.expense, o.prev.paid - o.prev.expense),
            count: pctChange(t.count, o.prev.count),
        };
        o.today.vsYesterday = pctChange(o.today.sold, o.today.ySold);
        return o;
    });

    // Bugun kim oldinda (tushum bo'yicha). Teng yoki 0 — hech kim.
    let leader = null;
    if (list.length > 1) {
        const sorted = [...list].sort((a, b) => b.today.sold - a.today.sold);
        if (sorted[0].today.sold > sorted[1].today.sold) leader = sorted[0].id;
    }

    return {
        granularity: gran,
        labels: labels.map(l => l.key),
        range: { from: from.toISOString(), to: to.toISOString(), prevFrom: prevFrom.toISOString(), prevTo: prevTo.toISOString() },
        leader,
        branches: list,
        generatedAt: new Date().toISOString(),
    };
}

// Kesh bilan. scope = "all" yoki filial id; admin bo'lmaganlar uchun route o'z filialini beradi.
async function getCompare({ from, to, scope, fresh = false }) {
    const real = branchIds();
    let allowedIds;
    if (scope === ALL) allowedIds = real;
    else allowedIds = [scope]; // "sang" | "toda" | "test" (dasturchi o'z TEST filialini ko'radi)
    if (!allowedIds.every(id => getBranches()[id])) allowedIds = real;

    const key = `${allowedIds.join(",")}|${from.getTime()}|${to.getTime()}`;
    const hit = _cache.get(key);
    if (!fresh && hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.data;

    const data = await compute({ from, to, allowedIds });
    _cache.set(key, { at: Date.now(), data });
    if (_cache.size > 60) { // xotira o'smasin
        for (const [k, v] of _cache) if (Date.now() - v.at > CACHE_TTL_MS) _cache.delete(k);
    }
    return data;
}

module.exports = { getCompare, clearCompareCache, _internals: { compute, pctChange, pickGranularity, buildLabels } };
