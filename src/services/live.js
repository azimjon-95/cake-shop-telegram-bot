// Panelga "ma'lumot o'zgardi" signali (ma'lumot yubormaydi — panel o'zi tasdiqlangan so'rov bilan oladi)
function notifyRefresh() {
    try { global.io?.emit("refresh"); } catch { /* panel signali asosiy amalni buzmasin */ }
}
module.exports = { notifyRefresh };
