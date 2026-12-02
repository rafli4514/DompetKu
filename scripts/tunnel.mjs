import { spawn } from "node:child_process";
import http from "node:http";

const PORT = Number(process.env.PORT || 3000);
const TARGET_URL = `http://localhost:${PORT}`;
const WITH_DEV = process.argv.includes("--with-dev");
const IS_WIN = process.platform === "win32";

const children = [];

function shutdown(code = 0) {
  for (const child of children) {
    if (!child.killed) {
      try {
        child.kill("SIGTERM");
      } catch {
        // ignore
      }
    }
  }
  process.exit(code);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

function isServerUp(url) {
  return new Promise((resolve) => {
    const req = http.get(url, () => {
      req.destroy();
      resolve(true);
    });
    req.on("error", () => resolve(false));
    req.setTimeout(1000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForServer(url, timeoutMs = 60_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isServerUp(url)) return true;
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

function startDevServer() {
  console.log(`\n[DompetKu] Menjalankan Next.js dev server di ${TARGET_URL}...`);
  const devProc = spawn(IS_WIN ? "npm.cmd" : "npm", ["run", "dev"], {
    stdio: "inherit",
    shell: IS_WIN,
    env: { ...process.env, PORT: String(PORT) },
  });
  children.push(devProc);
  devProc.on("exit", (code) => {
    if (code && code !== 0) {
      console.error(`[DompetKu] Dev server berhenti dengan kode ${code}`);
      shutdown(code);
    }
  });
}

function startTunnel() {
  console.log(`[DompetKu] Membuka Cloudflare HTTPS Tunnel ke ${TARGET_URL}...`);
  console.log("[DompetKu] Tunggu link https://*.trycloudflare.com lalu buka di HP kamu.\n");

  const cmd = IS_WIN ? "npx.cmd" : "npx";
  const tunnelProc = spawn(
    cmd,
    ["-y", "cloudflared", "tunnel", "--url", TARGET_URL],
    {
      stdio: ["inherit", "pipe", "pipe"],
      shell: IS_WIN,
    }
  );
  children.push(tunnelProc);

  let printedBanner = false;
  const handleOutput = (chunk) => {
    const text = chunk.toString();
    process.stdout.write(text);
    const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
    if (match && !printedBanner) {
      printedBanner = true;
      console.log("\n========================================================");
      console.log(`  DOMPETKU MOBILE HTTPS URL: ${match[0]}`);
      console.log("  Buka URL ini di browser HP (Android / iPhone).");
      console.log("  Tekan Ctrl + C untuk menghentikan tunnel.");
      console.log("========================================================\n");
    }
  };

  tunnelProc.stdout.on("data", handleOutput);
  tunnelProc.stderr.on("data", handleOutput);

  tunnelProc.on("exit", (code) => {
    console.log(`[DompetKu] Tunnel berhenti (kode ${code ?? 0}).`);
    shutdown(code ?? 0);
  });
}

async function main() {
  if (WITH_DEV) {
    const alreadyUp = await isServerUp(TARGET_URL);
    if (alreadyUp) {
      console.log(`[DompetKu] Server sudah aktif di ${TARGET_URL}, langsung buka tunnel...`);
    } else {
      startDevServer();
      const ready = await waitForServer(TARGET_URL);
      if (!ready) {
        console.error(`[DompetKu] Timeout menunggu server di ${TARGET_URL}.`);
        shutdown(1);
        return;
      }
    }
  } else {
    const up = await isServerUp(TARGET_URL);
    if (!up) {
      console.warn(
        `[DompetKu] Peringatan: belum ada server di ${TARGET_URL}. Jalankan "npm run dev" di terminal lain, atau gunakan "npm run dev:mobile" sekaligus.\n`
      );
    }
  }

  startTunnel();
}

void main();
