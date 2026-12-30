// Avoz STT: to'g'ri so'rov, xatoda OpenAI zaxirasi, kalit yo'qligida eski yo'l (tarmoqsiz, lokal server)
process.env.BOT_TOKEN = "123456789:AAH-testtokentesttokentesttoken12345";
process.env.OPENAI_API_KEY = "sk-test";
const path = require("path");
const fs = require("fs");
const os = require("os");
const http = require("http");
const { execFileSync } = require("child_process");
const { test, eq, run } = require("./_harness");
const R = (p) => path.join(__dirname, "..", "src", p);

const { openai } = require(R("services/openai"));
let openaiCalls = 0;
openai.audio.transcriptions.create = async ({ file }) => { openaiCalls++; file.destroy(); return { text: "openai matni" }; };
const { transcribeLocalFile } = require(R("services/stt"));

const ogg = path.join(os.tmpdir(), "avoz-test.ogg");
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "sine=duration=2", "-c:a", "libopus", ogg]);

let status = 200, seen;
const srv = http.createServer((req, res) => {
    req.resume();
    req.on("end", () => {
        seen = [req.method, req.url, req.headers.authorization];
        res.writeHead(status, { "content-type": "application/json" });
        res.end(JSON.stringify(status === 200 ? { text: "tort 140 ming" } : { error: { code: "x", message: "x" } }));
    });
});
const ready = new Promise(r => srv.listen(0, () => { process.env.AVOZ_BASE_URL = `http://localhost:${srv.address().port}/v1`; r(); }));

test("kalit yo'q → faqat OpenAI", async () => {
    await ready; delete process.env.AVOZ_API_KEY; openaiCalls = 0;
    eq(await transcribeLocalFile(ogg), "openai matni"); eq(openaiCalls, 1);
});
test("kalit bor → Avoz, OpenAI chaqirilmaydi", async () => {
    process.env.AVOZ_API_KEY = "av_test"; status = 200; openaiCalls = 0;
    eq(await transcribeLocalFile(ogg), "tort 140 ming");
    eq(seen, ["POST", "/v1/audio/transcriptions", "Bearer av_test"]); eq(openaiCalls, 0);
});
test("limit tugasa (402) → OpenAI zaxirasi", async () => {
    status = 402; openaiCalls = 0;
    eq(await transcribeLocalFile(ogg), "openai matni"); eq(openaiCalls, 1); srv.close();
});
run("AVOZ STT");
