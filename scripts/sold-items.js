// Sotilgan mahsulot nomlari ro'yxati (faqat O'QIYDI, bazaga hech narsa yozmaydi).
//   node scripts/sold-items.js         → eng ko'p sotilgan 150 ta nom
//   node scripts/sold-items.js 300     → 300 tasi
require("dotenv").config();
const { mongoose } = require("../src/db");
const Sale = require("../src/models/Sale");

(async () => {
    const limit = Math.max(1, Number(process.argv[2]) || 150);
    await mongoose.connect(process.env.MONGO_URI, { autoIndex: false });
    const rows = await Sale.aggregate([
        { $match: { branchId: { $ne: "test" } } },
        { $unwind: "$items" },
        { $group: { _id: { name: { $toLower: { $trim: { input: "$items.name" } } }, price: "$items.price" }, n: { $sum: 1 } } },
        { $sort: { n: -1 } },
        // har nom uchun: jami soni va eng ko'p uchragan narx
        { $group: { _id: "$_id.name", count: { $sum: "$n" }, price: { $first: "$_id.price" } } },
        { $sort: { count: -1 } },
        { $limit: limit },
    ]).allowDiskUse(true);
    for (const r of rows) console.log(`${r.count}\t${r.price}\t${String(r._id).replace(/\d{7,}/g, "***")}`);
    console.log(`\nJami: ${rows.length} ta nom (soni | odatiy narx | nom)`);
    await mongoose.disconnect();
})().catch((e) => { console.error("Xato:", e.message); process.exit(1); });
