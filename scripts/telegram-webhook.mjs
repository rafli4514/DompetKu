import fs from "node:fs";
import path from "node:path";

function loadEnv() {
  const out = {};
  for (const file of [".env", ".env.local"]) {
    const full = path.join(process.cwd(), file);
    if (!fs.existsSync(full)) continue;
    for (const line of fs.readFileSync(full, "utf8").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const idx = trimmed.indexOf("=");
      if (idx === -1) continue;
      const k = trimmed.slice(0, idx).trim();
      const v = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
      out[k] = v;
    }
  }
  return out;
}

const env = loadEnv();
const token = env.TELEGRAM_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || "";
const secret = env.TELEGRAM_WEBHOOK_SECRET || process.env.TELEGRAM_WEBHOOK_SECRET || "";
const arg = (process.argv[2] || "").trim();

if (!token) {
  console.error("[DompetKu] TELEGRAM_BOT_TOKEN wajib diisi di .env");
  process.exit(1);
}

if (!arg || arg === "--info") {
  const res = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
  console.log(JSON.stringify(await res.json(), null, 2));
  process.exit(0);
}

if (arg === "--delete") {
  const res = await fetch(`https://api.telegram.org/bot${token}/deleteWebhook`, {
    method: "POST",
  });
  console.log(JSON.stringify(await res.json(), null, 2));
  process.exit(0);
}

if (!arg.startsWith("https://")) {
  console.error(
    "Gunakan: npm run telegram:webhook -- https://domain-vercel-kamu.vercel.app"
  );
  process.exit(1);
}

if (!secret) {
  console.error("[DompetKu] TELEGRAM_WEBHOOK_SECRET wajib diisi di .env");
  process.exit(1);
}

const webhookUrl = arg.endsWith("/api/telegram/webhook")
  ? arg
  : `${arg.replace(/\/+$/, "")}/api/telegram/webhook`;

const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    url: webhookUrl,
    secret_token: secret,
    allowed_updates: ["message", "callback_query"],
  }),
});

console.log(`Target Webhook: ${webhookUrl}`);
console.log(JSON.stringify(await res.json(), null, 2));
