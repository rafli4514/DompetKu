"use client";

import { useEffect, useState } from "react";
import { DotLottieReact, setWasmUrl } from "@lottiefiles/dotlottie-react";

const LOCAL_WASM_URL = "/loading/dotlottie-player.wasm";
const ANIMATION_JSON_URL = "/loading/Wallet-Loading-Animation.json";

let wasmConfigured = false;
let cachedAnimationData: string | null = null;
let animationWarmupStarted = false;

function ensureLocalWasm() {
  if (!wasmConfigured && typeof window !== "undefined") {
    setWasmUrl(LOCAL_WASM_URL);
    wasmConfigured = true;
  }
}

function warmAnimationCache() {
  if (cachedAnimationData || animationWarmupStarted || typeof window === "undefined") {
    return;
  }
  animationWarmupStarted = true;
  void fetch(ANIMATION_JSON_URL)
    .then((res) => (res.ok ? res.text() : null))
    .then((text) => {
      if (text) cachedAnimationData = text;
    })
    .catch(() => {
      animationWarmupStarted = false;
    });
}

export function AppLoadingScreen({
  label = "Memuat DompetKu...",
  fullScreen = true,
}: {
  label?: string;
  fullScreen?: boolean;
}) {
  ensureLocalWasm();

  const [initialData] = useState<string | null>(() => cachedAnimationData);

  useEffect(() => {
    warmAnimationCache();
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`${
        fullScreen ? "min-h-dvh" : "min-h-[60dvh]"
      } w-full app-canvas-bg flex flex-col items-center justify-center px-6 py-10 text-ink-black`}
    >
      <div className="flex flex-col items-center justify-center gap-3 text-center">
        <div className="h-44 w-44 sm:h-52 sm:w-52 shrink-0">
          <DotLottieReact
            data={initialData ?? undefined}
            src={initialData ? undefined : ANIMATION_JSON_URL}
            autoplay
            loop
            className="h-full w-full"
          />
        </div>

        <p className="font-ui text-xs font-medium text-ink-black/70">
          {label}
        </p>
      </div>
    </div>
  );
}
