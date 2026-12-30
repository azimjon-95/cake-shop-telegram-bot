// Avoz.uz (o'zbekcha STT) — OpenAI-mos API. AVOZ_API_KEY bo'lsa asosiy STT shu; xatoda OpenAI'ga qaytiladi.
// Hujjat: https://avoz.uz/api
const fs = require("fs");
const OpenAI = require("openai");

const hasAvoz = () => !!process.env.AVOZ_API_KEY;

async function avozTranscribe(filePath, timeout) {
    const client = new OpenAI({
        apiKey: process.env.AVOZ_API_KEY,
        baseURL: process.env.AVOZ_BASE_URL || "https://avoz.uz/v1",
        maxRetries: 0,
    });
    const stream = fs.createReadStream(filePath);
    stream.on("error", () => { });
    try {
        const r = await client.audio.transcriptions.create({ model: "avoz", file: stream }, { timeout });
        // 202 (navbatda) javobida matn bo'lmaydi
        if (typeof r?.text !== "string") throw new Error("AVOZ_NO_TEXT");
        return r;
    } finally {
        stream.destroy();
    }
}

module.exports = { hasAvoz, avozTranscribe };
