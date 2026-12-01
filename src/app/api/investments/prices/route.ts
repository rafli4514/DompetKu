import { NextResponse } from "next/server";
import type { AssetType, MarketProvider } from "@/types/finance";

export interface MarketPriceRequestItem {
  id: string;
  ticker: string;
  provider: MarketProvider;
  asset_type: AssetType;
}

export interface MarketHistoryPoint {
  date: string;
  priceIdr: number;
}

export interface MarketQuote {
  id: string;
  ticker: string;
  resolvedSymbol: string;
  provider: MarketProvider;
  priceIdr: number;
  priceNative: number;
  currency: string;
  dayChangePct: number | null;
  rangeChangePct: number | null;
  usdIdrRate?: number;
  history: MarketHistoryPoint[];
  fetchedAt: string;
  error?: string;
}

type RangeKey = "7d" | "1mo" | "3mo";

const VALID_PROVIDERS = new Set<MarketProvider>([
  "yahoo",
  "coingecko",
  "indodax",
  "gold_idr",
  "n8n_custom",
]);

const TICKER_REGEX = /^[A-Za-z0-9._^=-]{1,32}$/;
const TROY_OZ_TO_GRAM = 31.1034768;

const COINGECKO_SYMBOL_MAP: Record<string, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  SOL: "solana",
  BNB: "binancecoin",
  USDT: "tether",
  USDC: "usd-coin",
  XRP: "ripple",
  ADA: "cardano",
  DOGE: "dogecoin",
  TON: "the-open-network",
  SUI: "sui",
  LINK: "chainlink",
  AVAX: "avalanche-2",
  MATIC: "matic-network",
  POL: "polygon-ecosystem-token",
};

const quoteCache = new Map<string, { expiresAt: number; quote: MarketQuote }>();
let fxCache: { rate: number; expiresAt: number } | null = null;

async function fetchUsdIdrRate(): Promise<number> {
  const now = Date.now();
  if (fxCache && fxCache.expiresAt > now) {
    return fxCache.rate;
  }

  try {
    const res = await fetch(
      "https://query1.finance.yahoo.com/v8/finance/chart/USDIDR=X?range=5d&interval=1d",
      {
        headers: { "User-Agent": "DompetKu/1.0" },
        signal: AbortSignal.timeout(6000),
      }
    );
    if (res.ok) {
      const json = (await res.json()) as {
        chart?: {
          result?: Array<{ meta?: { regularMarketPrice?: number } }>;
        };
      };
      const rate = Number(json.chart?.result?.[0]?.meta?.regularMarketPrice ?? 0);
      if (rate > 10000 && rate < 30000) {
        fxCache = { rate, expiresAt: now + 5 * 60 * 1000 };
        return rate;
      }
    }
  } catch {
    // fallback below
  }

  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", {
      signal: AbortSignal.timeout(6000),
    });
    if (res.ok) {
      const json = (await res.json()) as { rates?: { IDR?: number } };
      const rate = Number(json.rates?.IDR ?? 0);
      if (rate > 10000 && rate < 30000) {
        fxCache = { rate, expiresAt: now + 5 * 60 * 1000 };
        return rate;
      }
    }
  } catch {
    // fallback constant
  }

  return 16200;
}

interface YahooChartResponse {
  chart?: {
    result?: Array<{
      meta?: {
        symbol?: string;
        currency?: string;
        regularMarketPrice?: number;
        chartPreviousClose?: number;
        previousClose?: number;
      };
      timestamp?: number[];
      indicators?: {
        quote?: Array<{ close?: Array<number | null> }>;
      };
    }>;
  };
}

async function fetchYahooSymbol(
  symbol: string,
  range: RangeKey
): Promise<{
  symbol: string;
  currency: string;
  price: number;
  prevClose: number | null;
  history: Array<{ date: string; close: number }>;
} | null> {
  const yahooRange = range === "7d" ? "5d" : range;
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol
  )}?range=${yahooRange}&interval=1d`;

  const res = await fetch(url, {
    headers: { "User-Agent": "DompetKu/1.0" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return null;

  const json = (await res.json()) as YahooChartResponse;
  const result = json.chart?.result?.[0];
  if (!result?.meta) return null;

  const timestamps = result.timestamp ?? [];
  const closes = result.indicators?.quote?.[0]?.close ?? [];
  const history: Array<{ date: string; close: number }> = [];

  for (let i = 0; i < timestamps.length; i++) {
    const c = closes[i];
    if (typeof c === "number" && Number.isFinite(c) && c > 0) {
      const date = new Date(timestamps[i] * 1000).toISOString().slice(0, 10);
      history.push({ date, close: c });
    }
  }

  const price =
    Number(result.meta.regularMarketPrice ?? 0) ||
    (history.length > 0 ? history[history.length - 1].close : 0);
  if (!price || !Number.isFinite(price)) return null;

  const prevClose =
    history.length >= 2
      ? history[history.length - 2].close
      : typeof result.meta.previousClose === "number"
        ? result.meta.previousClose
        : typeof result.meta.chartPreviousClose === "number"
          ? result.meta.chartPreviousClose
          : null;

  return {
    symbol: result.meta.symbol ?? symbol,
    currency: (result.meta.currency ?? "IDR").toUpperCase(),
    price,
    prevClose,
    history,
  };
}

function calcPct(current: number, base: number | null): number | null {
  if (!base || base <= 0 || !Number.isFinite(current)) return null;
  return Number((((current - base) / base) * 100).toFixed(2));
}

async function resolveQuote(
  item: MarketPriceRequestItem,
  range: RangeKey
): Promise<MarketQuote> {
  const fetchedAt = new Date().toISOString();
  const cleanTicker = item.ticker.trim();
  const cacheKey = `${item.provider}:${cleanTicker.toUpperCase()}:${range}`;
  const cached = quoteCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { ...cached.quote, id: item.id };
  }

  const makeError = (msg: string): MarketQuote => ({
    id: item.id,
    ticker: cleanTicker,
    resolvedSymbol: cleanTicker,
    provider: item.provider,
    priceIdr: 0,
    priceNative: 0,
    currency: "IDR",
    dayChangePct: null,
    rangeChangePct: null,
    history: [],
    fetchedAt,
    error: msg,
  });

  try {
    if (item.provider === "yahoo") {
      const upper = cleanTicker.toUpperCase();
      const candidates =
        item.asset_type === "saham" && /^[A-Z]{4}$/.test(upper)
          ? [`${upper}.JK`, upper]
          : [upper];

      let raw: Awaited<ReturnType<typeof fetchYahooSymbol>> = null;
      for (const sym of candidates) {
        raw = await fetchYahooSymbol(sym, range);
        if (raw) break;
      }

      if (!raw) {
        return makeError(`Simbol "${cleanTicker}" tidak ditemukan di Yahoo Finance.`);
      }

      const rate = raw.currency === "IDR" ? 1 : await fetchUsdIdrRate();
      const priceIdr = Math.round(raw.price * rate);
      const history: MarketHistoryPoint[] = raw.history.map((pt) => ({
        date: pt.date,
        priceIdr: Math.round(pt.close * rate),
      }));

      const quote: MarketQuote = {
        id: item.id,
        ticker: cleanTicker,
        resolvedSymbol: raw.symbol,
        provider: "yahoo",
        priceIdr,
        priceNative: Number(raw.price.toFixed(2)),
        currency: raw.currency,
        dayChangePct: calcPct(raw.price, raw.prevClose),
        rangeChangePct:
          history.length >= 2 ? calcPct(priceIdr, history[0].priceIdr) : null,
        usdIdrRate: raw.currency === "IDR" ? undefined : rate,
        history,
        fetchedAt,
      };
      quoteCache.set(cacheKey, { expiresAt: Date.now() + 60_000, quote });
      return quote;
    }

    if (item.provider === "gold_idr") {
      const [gold, usdIdr] = await Promise.all([
        fetchYahooSymbol("GC=F", range),
        fetchUsdIdrRate(),
      ]);

      if (!gold) {
        return makeError("Gagal mengambil harga emas spot (GC=F).");
      }

      const perGramIdr = Math.round((gold.price / TROY_OZ_TO_GRAM) * usdIdr);
      const prevGramIdr = gold.prevClose
        ? Math.round((gold.prevClose / TROY_OZ_TO_GRAM) * usdIdr)
        : null;
      const history: MarketHistoryPoint[] = gold.history.map((pt) => ({
        date: pt.date,
        priceIdr: Math.round((pt.close / TROY_OZ_TO_GRAM) * usdIdr),
      }));

      const quote: MarketQuote = {
        id: item.id,
        ticker: cleanTicker || "XAU",
        resolvedSymbol: "XAU/IDR (per gram)",
        provider: "gold_idr",
        priceIdr: perGramIdr,
        priceNative: Number(gold.price.toFixed(2)),
        currency: "USD/oz",
        dayChangePct: calcPct(perGramIdr, prevGramIdr),
        rangeChangePct:
          history.length >= 2 ? calcPct(perGramIdr, history[0].priceIdr) : null,
        usdIdrRate: usdIdr,
        history,
        fetchedAt,
      };
      quoteCache.set(cacheKey, { expiresAt: Date.now() + 60_000, quote });
      return quote;
    }

    if (item.provider === "coingecko") {
      const coinId =
        COINGECKO_SYMBOL_MAP[cleanTicker.toUpperCase()] ?? cleanTicker.toLowerCase();
      const days = range === "7d" ? 7 : range === "3mo" ? 90 : 30;
      const headers: Record<string, string> = { Accept: "application/json" };
      if (process.env.COINGECKO_API_KEY) {
        headers["x-cg-demo-api-key"] = process.env.COINGECKO_API_KEY;
      }

      const res = await fetch(
        `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(
          coinId
        )}/market_chart?vs_currency=idr&days=${days}&interval=daily`,
        { headers, signal: AbortSignal.timeout(8000) }
      );

      if (!res.ok) {
        return makeError(
          `CoinGecko tidak merespons untuk "${coinId}" (HTTP ${res.status}). Coba provider Indodax.`
        );
      }

      const json = (await res.json()) as { prices?: Array<[number, number]> };
      const points = (json.prices ?? []).filter(
        (pair) => Array.isArray(pair) && Number.isFinite(pair[1]) && pair[1] > 0
      );

      if (points.length === 0) {
        return makeError(`Data harga CoinGecko kosong untuk "${coinId}".`);
      }

      // Deduplicate by YYYY-MM-DD keeping latest price for each day
      const byDay = new Map<string, number>();
      for (const [ts, val] of points) {
        byDay.set(new Date(ts).toISOString().slice(0, 10), Math.round(val));
      }
      const history: MarketHistoryPoint[] = Array.from(byDay.entries()).map(
        ([date, priceIdr]) => ({ date, priceIdr })
      );

      const latest = history[history.length - 1].priceIdr;
      const prev = history.length >= 2 ? history[history.length - 2].priceIdr : null;

      const quote: MarketQuote = {
        id: item.id,
        ticker: cleanTicker,
        resolvedSymbol: coinId.toUpperCase(),
        provider: "coingecko",
        priceIdr: latest,
        priceNative: latest,
        currency: "IDR",
        dayChangePct: calcPct(latest, prev),
        rangeChangePct:
          history.length >= 2 ? calcPct(latest, history[0].priceIdr) : null,
        history,
        fetchedAt,
      };
      quoteCache.set(cacheKey, { expiresAt: Date.now() + 60_000, quote });
      return quote;
    }

    if (item.provider === "indodax") {
      const normalized = cleanTicker.toLowerCase().replace(/[^a-z0-9]/g, "");
      const pair = normalized.endsWith("idr") ? normalized : `${normalized}idr`;
      const res = await fetch(`https://indodax.com/api/ticker/${pair}`, {
        signal: AbortSignal.timeout(8000),
      });

      if (!res.ok) {
        return makeError(`Pair "${pair}" tidak ditemukan di Indodax.`);
      }

      const json = (await res.json()) as {
        ticker?: { last?: string; high?: string; low?: string };
      };
      const last = Math.round(Number(json.ticker?.last ?? 0));
      const low = Math.round(Number(json.ticker?.low ?? 0));
      const high = Math.round(Number(json.ticker?.high ?? 0));

      if (!last) {
        return makeError(`Harga Indodax tidak valid untuk "${pair}".`);
      }

      const mid = low > 0 && high > 0 ? Math.round((low + high) / 2) : null;
      const today = new Date().toISOString().slice(0, 10);
      const history: MarketHistoryPoint[] =
        low > 0 && high > 0
          ? [
              { date: "24j Low", priceIdr: low },
              { date: "24j High", priceIdr: high },
              { date: today, priceIdr: last },
            ]
          : [{ date: today, priceIdr: last }];

      const quote: MarketQuote = {
        id: item.id,
        ticker: cleanTicker,
        resolvedSymbol: pair.toUpperCase(),
        provider: "indodax",
        priceIdr: last,
        priceNative: last,
        currency: "IDR",
        dayChangePct: calcPct(last, mid),
        rangeChangePct: null,
        history,
        fetchedAt,
      };
      quoteCache.set(cacheKey, { expiresAt: Date.now() + 60_000, quote });
      return quote;
    }

    if (item.provider === "n8n_custom") {
      const webhookUrl = process.env.N8N_MARKET_WEBHOOK_URL?.trim();
      if (!webhookUrl) {
        return makeError(
          "N8N_MARKET_WEBHOOK_URL belum diisi di .env.local untuk Custom API."
        );
      }

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (process.env.N8N_WEBHOOK_SECRET) {
        headers["x-dompetku-secret"] = process.env.N8N_WEBHOOK_SECRET;
      }

      const res = await fetch(webhookUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({
          ticker: cleanTicker,
          asset_type: item.asset_type,
          range,
        }),
        signal: AbortSignal.timeout(8000),
      });

      if (!res.ok) {
        return makeError(`Custom n8n API gagal (HTTP ${res.status}).`);
      }

      const json = (await res.json()) as {
        price_idr?: number;
        change_pct?: number;
        history?: Array<{ date: string; price_idr: number }>;
      };
      const priceIdr = Math.round(Number(json.price_idr ?? 0));
      if (!priceIdr) {
        return makeError("Respons Custom API harus mengandung field price_idr.");
      }

      const history: MarketHistoryPoint[] = Array.isArray(json.history)
        ? json.history
            .filter((h) => h && typeof h.date === "string" && Number(h.price_idr) > 0)
            .map((h) => ({ date: h.date, priceIdr: Math.round(Number(h.price_idr)) }))
        : [{ date: fetchedAt.slice(0, 10), priceIdr }];

      const quote: MarketQuote = {
        id: item.id,
        ticker: cleanTicker,
        resolvedSymbol: cleanTicker.toUpperCase(),
        provider: "n8n_custom",
        priceIdr,
        priceNative: priceIdr,
        currency: "IDR",
        dayChangePct:
          typeof json.change_pct === "number" ? Number(json.change_pct.toFixed(2)) : null,
        rangeChangePct:
          history.length >= 2 ? calcPct(priceIdr, history[0].priceIdr) : null,
        history,
        fetchedAt,
      };
      quoteCache.set(cacheKey, { expiresAt: Date.now() + 60_000, quote });
      return quote;
    }

    return makeError("Provider tidak dikenal.");
  } catch {
    return makeError("Gagal menghubungi API pasar eksternal (timeout/offline).");
  }
}

export async function POST(request: Request) {
  let body: { items?: unknown; range?: unknown };
  try {
    body = (await request.json()) as { items?: unknown; range?: unknown };
  } catch {
    return NextResponse.json(
      { ok: false, error: { message: "Payload JSON tidak valid." } },
      { status: 400 }
    );
  }

  const rawItems = Array.isArray(body.items) ? body.items.slice(0, 20) : [];
  const range: RangeKey =
    body.range === "7d" || body.range === "3mo" ? body.range : "1mo";

  const validItems: MarketPriceRequestItem[] = [];
  for (const entry of rawItems) {
    if (!entry || typeof entry !== "object") continue;
    const rec = entry as Record<string, unknown>;
    const id = typeof rec.id === "string" ? rec.id : "";
    const provider = rec.provider as MarketProvider;
    const ticker =
      typeof rec.ticker === "string" && rec.ticker.trim()
        ? rec.ticker.trim()
        : provider === "gold_idr"
          ? "XAU"
          : "";
    const assetType = (typeof rec.asset_type === "string"
      ? rec.asset_type
      : "lainnya") as AssetType;

    if (!id || !VALID_PROVIDERS.has(provider)) continue;
    if (!TICKER_REGEX.test(ticker)) continue;

    validItems.push({ id, ticker, provider, asset_type: assetType });
  }

  if (validItems.length === 0) {
    return NextResponse.json({ ok: true, data: { quotes: [], range } });
  }

  const quotes = await Promise.all(
    validItems.map((item) => resolveQuote(item, range))
  );

  return NextResponse.json({
    ok: true,
    data: {
      quotes,
      range,
      syncedAt: new Date().toISOString(),
    },
  });
}
