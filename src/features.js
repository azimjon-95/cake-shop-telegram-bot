// Qo'shimcha funksiyalar. Hammasi sukut bo'yicha O'CHIQ.
// Qayta yoqish: .env ga, masalan, FEATURE_CASHBACK=true yozib, serverni qayta ishga tushiring.
require("dotenv").config();

const on = (name) => String(process.env[name] || "").trim().toLowerCase() === "true";

module.exports = {
    CASHBACK: on("FEATURE_CASHBACK"),        // Kashback tugmasi, mijoz boti, referal, chekdagi QR
    INSTAGRAM: on("FEATURE_INSTAGRAM"),      // Guruh rasmlarini yig'ib Instagramga joylash
    SMART_NOTIFY: on("FEATURE_SMART_NOTIFY"),// Avto-eslatmalar (qarz, kam savdo, bayram, pishiruvchi rejasi)
    STATS_NOTIFY: on("FEATURE_STATS_NOTIFY"),// Kun davomida avtomatik statistika xabarlari
    WEB_ORDER: on("FEATURE_WEB_ORDER"),      // Mini App orqali tort zakazi
    OFFLINE: on("FEATURE_OFFLINE"),          // Offline sotuv/chiqim va sinxronlash
};
