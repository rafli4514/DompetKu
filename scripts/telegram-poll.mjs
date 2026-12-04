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
const port = Number(process.env.PORT || 3000);
const localWebhookUrl = `http://localhost:${port}/api/telegram/webhook`;

if (!token || !secret) {
  console.error("[DompetKu] TELEGRAM_BOT_TOKEN dan TELEGRAM_WEBHOOK_SECRET wajib diisi di .env");
  process.exit(1);
}

// Clear webhook so getUpdates polling can receive messages locally
await fetch(`https://api.telegram.org/bot${token}/deleteWebhook`, {
  method: "POST",
});

const meRes = await fetch(`https://api.telegram.org/bot${token}/getMe`);
const me = await meRes.json();
const botUsername = me?.result?.username || "bot";

console.log(`\n[DompetKu] Telegram Local Polling aktif untuk @${botUsername}`);
console.log(`[DompetKu] Meneruskan update ke ${localWebhookUrl}`);
console.log("[DompetKu] Pastikan `npm run dev` sedang berjalan. Tekan Ctrl+C untuk berhenti.\n");

let offset = 0;

while (true) {
  try {
    const res = await fetch(
      `https://api.telegram.org/bot${token}/getUpdates?timeout=25&offset=${offset}`,
      { signal: AbortSignal.timeout(35_000) }
    );
    const data = await res.json();
    if (!data?.ok || !Array.isArray(data.result)) {
      await new Promise((r) => setTimeout(r, 2000));
      continue;
    }

    for (const update of data.result) {
      offset = Math.max(offset, Number(update.update_id) + 1);
      const kind = update.callback_query
        ? `callback:${update.callback_query.data}`
        : update.message?.photo
          ? "photo"
          : `text:${update.message?.text || ""}`;
      console.log(`[TG -> Local] #${update.update_id} (${kind})`);

      const forward = await fetch(localWebhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-telegram-bot-api-secret-token": secret,
        },
        body: JSON.stringify(update),
        signal: AbortSignal.timeout(30_000),
      });

      if (!forward.ok) {
        const body = await forward.text();
        console.error(`[Local -> Error] HTTP ${forward.status}: ${body.slice(0, 200)}`);
      } else {
        console.log(`[Local -> OK] HTTP ${forward.status}`);
      }
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[Poll Retry] ${msg}`);
    await new Promise((r) => setTimeout(r, 2000));
  }
}
