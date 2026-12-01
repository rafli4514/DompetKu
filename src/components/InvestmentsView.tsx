"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Activity,
  Check,
  Link2,
  Plus,
  RefreshCw,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MarketQuote } from "@/app/api/investments/prices/route";
import {
  ASSET_TYPE_LABELS,
  MARKET_PROVIDER_LABELS,
  type AssetType,
  type Investment,
  type InvestmentActionType,
  type MarketProvider,
} from "@/types/finance";
import { InvestmentPortfolioCharts } from "./EclipseCharts";
import { RupiahInput } from "./RupiahInput";
import { useWorkspace } from "./WorkspaceProvider";

type MarketRange = "7d" | "1mo" | "3mo";

function defaultProviderForAsset(assetType: AssetType): MarketProvider {
  if (assetType === "saham") return "yahoo";
  if (assetType === "kripto") return "coingecko";
  if (assetType === "emas") return "gold_idr";
  return "manual";
}

function tickerPlaceholder(provider: MarketProvider): string {
  switch (provider) {
    case "yahoo":
      return "BBCA.JK, BBRI.JK, AAPL, VOO";
    case "coingecko":
      return "BTC, ETH, SOL, atau coin id";
    case "indodax":
      return "BTC, ETH, SOL, USDT";
    case "gold_idr":
      return "XAU (otomatis emas/gram IDR)";
    case "n8n_custom":
      return "Kode aset untuk webhook n8n";
    default:
      return "Opsional";
  }
}

function unitHint(assetType: AssetType): string {
  if (assetType === "saham") return "lembar (1 lot = 100)";
  if (assetType === "emas") return "gram";
  if (assetType === "kripto") return "koin";
  return "unit";
}

export function InvestmentsView() {
  const {
    accounts,
    investments,
    formatMoney,
    privacyMode,
    addInvestment,
    updateInvestmentMarket,
    recordInvestmentTx,
    removeInvestment,
    notify,
  } = useWorkspace();

  const areaGradId = `inv-area-${useId().replace(/:/g, "")}`;

  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.is_archived && a.type !== "credit_card"),
    [accounts]
  );

  // Add asset form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [invName, setInvName] = useState("");
  const [invType, setInvType] = useState<AssetType>("saham");
  const [invAmount, setInvAmount] = useState("");
  const [invAcc, setInvAcc] = useState(activeAccounts[0]?.id ?? "");
  const [invProvider, setInvProvider] = useState<MarketProvider>("yahoo");
  const [invTicker, setInvTicker] = useState("");
  const [invUnits, setInvUnits] = useState("");
  const [invNotes, setInvNotes] = useState("");

  // Transaction (Buy / Sell / Valuation Update) form
  const [txInvId, setTxInvId] = useState<string | null>(null);
  const [txInvAction, setTxInvAction] = useState<InvestmentActionType>("buy");
  const [txInvAmt, setTxInvAmt] = useState("");
  const [txInvAcc, setTxInvAcc] = useState(activeAccounts[0]?.id ?? "");

  // Edit market API / ticker config
  const [apiEditId, setApiEditId] = useState<string | null>(null);
  const [editProvider, setEditProvider] = useState<MarketProvider>("manual");
  const [editTicker, setEditTicker] = useState("");
  const [editUnits, setEditUnits] = useState("");

  // External Market Live State
  const [range, setRange] = useState<MarketRange>("1mo");
  const [quotes, setQuotes] = useState<Record<string, MarketQuote>>({});
  const [syncing, setSyncing] = useState(false);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [selectedChartId, setSelectedChartId] = useState<string | null>(null);
  const hasAutoFetchedRef = useRef(false);

  const trackedInvestments = useMemo(
    () =>
      investments.filter(
        (inv) =>
          inv.market_provider &&
          inv.market_provider !== "manual" &&
          (Boolean(inv.ticker?.trim()) || inv.market_provider === "gold_idr")
      ),
    [investments]
  );

  const activeChartAsset = useMemo(() => {
    if (selectedChartId) {
      const found = trackedInvestments.find((i) => i.id === selectedChartId);
      if (found) return found;
    }
    return trackedInvestments[0] ?? null;
  }, [selectedChartId, trackedInvestments]);

  const fetchLivePrices = useCallback(
    async (targetRange: MarketRange, silent = false) => {
      if (trackedInvestments.length === 0) {
        if (!silent) notify("Belum ada aset yang dihubungkan ke API pasar.");
        return;
      }

      setSyncing(true);
      try {
        const res = await fetch("/api/investments/prices", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            range: targetRange,
            items: trackedInvestments.map((inv) => ({
              id: inv.id,
              ticker: inv.ticker || (inv.market_provider === "gold_idr" ? "XAU" : ""),
              provider: inv.market_provider ?? "manual",
              asset_type: inv.asset_type,
            })),
          }),
        });

        const json = (await res.json()) as {
          ok: boolean;
          data?: { quotes: MarketQuote[]; syncedAt: string };
          error?: { message: string };
        };

        if (!json.ok || !json.data) {
          if (!silent) notify(json.error?.message ?? "Gagal menyinkronkan harga pasar.");
          return;
        }

        const nextMap: Record<string, MarketQuote> = {};
        for (const q of json.data.quotes) {
          nextMap[q.id] = q;
        }
        setQuotes(nextMap);
        setSyncedAt(json.data.syncedAt);

        const okCount = json.data.quotes.filter((q) => !q.error && q.priceIdr > 0).length;
        if (!silent) {
          notify(
            okCount > 0
              ? `Harga live diperbarui (${okCount}/${json.data.quotes.length} aset).`
              : "Tidak dapat mengambil harga pasar (cek koneksi/ticker)."
          );
        }
      } catch {
        if (!silent) notify("Gagal menghubungi endpoint harga pasar.");
      } finally {
        setSyncing(false);
      }
    },
    [trackedInvestments, notify]
  );

  // Auto-fetch live market data once on page load when tracked assets exist
  useEffect(() => {
    if (trackedInvestments.length > 0 && !hasAutoFetchedRef.current) {
      hasAutoFetchedRef.current = true;
      void fetchLivePrices(range, true);
    }
  }, [trackedInvestments.length, fetchLivePrices, range]);

  const totals = useMemo(() => {
    let cost = 0;
    let value = 0;
    for (const inv of investments) {
      cost += inv.cost_basis;
      value += inv.current_value;
    }
    const profit = value - cost;
    const profitPct = cost > 0 ? ((profit / cost) * 100).toFixed(1) : "0.0";
    return { cost, value, profit, profitPct };
  }, [investments]);

  const handleCreateInvestment = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(invAmount.replace(/[^\d]/g, "") || "0");
    const parsedUnits = invUnits.trim()
      ? Number(invUnits.replace(",", "."))
      : null;
    if (!invName.trim()) return;

    const res = await addInvestment({
      name: invName,
      asset_type: invType,
      initial_amount: num,
      account_id: invAcc || null,
      notes: invNotes,
      market_provider: invProvider,
      ticker:
        invProvider === "manual"
          ? null
          : invTicker.trim() || (invProvider === "gold_idr" ? "XAU" : null),
      units: parsedUnits && Number.isFinite(parsedUnits) && parsedUnits > 0 ? parsedUnits : null,
    });

    if (res.ok) {
      setInvName("");
      setInvAmount("");
      setInvTicker("");
      setInvUnits("");
      setInvNotes("");
      setShowCreateForm(false);
    }
  };

  const handleRecordInvTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txInvId) return;
    const num = Number(txInvAmt.replace(/[^\d]/g, ""));
    if (num <= 0) return;

    const res = await recordInvestmentTx({
      investment_id: txInvId,
      action: txInvAction,
      amount: num,
      account_id: txInvAction === "valuation_update" ? null : txInvAcc || null,
      note: "",
    });
    if (res.ok) {
      setTxInvId(null);
      setTxInvAmt("");
    }
  };

  const openApiEditor = (inv: Investment) => {
    setApiEditId(inv.id);
    setEditProvider(inv.market_provider ?? defaultProviderForAsset(inv.asset_type));
    setEditTicker(inv.ticker ?? (inv.asset_type === "emas" ? "XAU" : ""));
    setEditUnits(inv.units ? String(inv.units) : "");
  };

  const handleSaveApiConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiEditId) return;
    const parsedUnits = editUnits.trim()
      ? Number(editUnits.replace(",", "."))
      : null;

    const res = await updateInvestmentMarket({
      id: apiEditId,
      market_provider: editProvider,
      ticker:
        editProvider === "manual"
          ? null
          : editTicker.trim() || (editProvider === "gold_idr" ? "XAU" : null),
      units:
        parsedUnits && Number.isFinite(parsedUnits) && parsedUnits > 0
          ? parsedUnits
          : null,
    });
    if (res.ok) {
      setApiEditId(null);
    }
  };

  const applyLiveValuation = async (inv: Investment) => {
    const q = quotes[inv.id];
    if (!q || q.error || q.priceIdr <= 0 || !inv.units || inv.units <= 0) return;
    const nextVal = Math.round(q.priceIdr * inv.units);
    await recordInvestmentTx({
      investment_id: inv.id,
      action: "valuation_update",
      amount: nextVal,
      account_id: null,
      note: `Sync live ${q.resolvedSymbol} (${q.provider})`,
    });
  };

  const applyAllLiveValuations = async () => {
    let applied = 0;
    for (const inv of trackedInvestments) {
      const q = quotes[inv.id];
      if (q && !q.error && q.priceIdr > 0 && inv.units && inv.units > 0) {
        const nextVal = Math.round(q.priceIdr * inv.units);
        if (nextVal > 0 && nextVal !== inv.current_value) {
          await recordInvestmentTx({
            investment_id: inv.id,
            action: "valuation_update",
            amount: nextVal,
            account_id: null,
            note: `Sync live ${q.resolvedSymbol}`,
          });
          applied++;
        }
      }
    }
    if (applied === 0) {
      notify("Semua nilai pasar sudah sesuai harga live (atau isi jumlah unit dulu).");
    }
  };

  const activeQuote = activeChartAsset ? quotes[activeChartAsset.id] : undefined;
  const activeEstimatedValue =
    activeQuote &&
    !activeQuote.error &&
    activeQuote.priceIdr > 0 &&
    activeChartAsset?.units
      ? Math.round(activeQuote.priceIdr * activeChartAsset.units)
      : null;

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Compact Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-label text-[10px] sm:text-[11px] uppercase tracking-[0.18em]">
            PORTOFOLIO &amp; PANTAU PASAR LIVE
          </p>
          <h1 className="mt-1 font-display eclipse-page-title font-light">
            Investasi
          </h1>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            disabled={syncing}
            onClick={() => void fetchLivePrices(range, false)}
            className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-paper-white px-3.5 sm:px-4 py-2 font-mono-label text-[10px] sm:text-[11px] uppercase tracking-[0.1em] text-ink-black hover:bg-eclipse-green transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              size={14}
              strokeWidth={1.5}
              className={syncing ? "animate-spin" : ""}
              aria-hidden="true"
            />
            {syncing ? "MEMUAT..." : "SYNC LIVE"}
          </button>

          <button
            type="button"
            onClick={() => setShowCreateForm((prev) => !prev)}
            className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-4 sm:px-5 py-2 font-ui text-sm font-medium uppercase tracking-[0.1em] text-ink-black cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000]"
          >
            {showCreateForm ? (
              <X size={15} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
            )}
            {showCreateForm ? "TUTUP FORM" : "TAMBAH ASET"}
          </button>
        </div>
      </div>

      {/* Compact 3-Stat KPI Strip (2+1 on mobile, 3-col on sm+) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="col-span-2 sm:col-span-1 rounded-[25px] border border-ink-black bg-eclipse-green p-4 sm:p-5 min-w-0">
          <p className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
            NILAI PASAR PORTOFOLIO
          </p>
          <p className="mt-1.5 font-ui text-2xl sm:text-3xl font-bold leading-none break-words">
            {formatMoney(totals.value)}
          </p>
          <p className="mt-1.5 font-mono-label text-[10px] uppercase opacity-80">
            {investments.length} ASET · {trackedInvestments.length} API LIVE
          </p>
        </div>

        <div className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-5 min-w-0">
          <p className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
            TOTAL MODAL
          </p>
          <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none break-words">
            {formatMoney(totals.cost)}
          </p>
          <p className="mt-1.5 font-mono-label text-[9px] sm:text-[10px] uppercase opacity-75">
            COST BASIS
          </p>
        </div>

        <div className="rounded-[25px] border border-ink-black bg-ink-black p-4 sm:p-5 text-paper-white min-w-0">
          <p className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
            PROFIT / LOSS
          </p>
          <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none break-words">
            {totals.profit >= 0 ? "+" : ""}
            {formatMoney(totals.profit)}
          </p>
          <p className="mt-1.5 font-mono-label text-[9px] sm:text-[10px] uppercase opacity-80">
            {totals.profit >= 0 ? "+" : ""}
            {totals.profitPct}%
          </p>
        </div>
      </section>

      {/* On-Demand Add Asset Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateInvestment}
          className="rounded-[25px] border-2 border-ink-black bg-paper-white p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <p className="font-mono-label text-[11px] uppercase tracking-[0.18em]">
              TAMBAH INSTRUMEN INVESTASI BARU
            </p>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              aria-label="Tutup form tambah aset"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[25px] border border-ink-black hover:bg-eclipse-green cursor-pointer"
            >
              <X size={14} strokeWidth={1.5} />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="inv-name" className="block font-mono-label text-[10px] uppercase">
                NAMA ASET
              </label>
              <input
                id="inv-name"
                type="text"
                required
                value={invName}
                onChange={(e) => setInvName(e.target.value)}
                placeholder="Contoh: Saham BBCA / Bitcoin"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2 font-ui text-base"
              />
            </div>

            <div>
              <label htmlFor="inv-type" className="block font-mono-label text-[10px] uppercase">
                KELAS ASET
              </label>
              <select
                id="inv-type"
                value={invType}
                onChange={(e) => {
                  const next = e.target.value as AssetType;
                  setInvType(next);
                  setInvProvider(defaultProviderForAsset(next));
                  if (next === "emas") setInvTicker("XAU");
                }}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2 font-ui text-base"
              >
                {Object.entries(ASSET_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="inv-amt" className="block font-mono-label text-[10px] uppercase">
                MODAL AWAL (IDR)
              </label>
              <RupiahInput
                id="inv-amt"
                allowZero
                value={invAmount}
                onValueChange={setInvAmount}
                placeholder="5.000.000"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2 font-ui text-base font-bold"
              />
            </div>

            <div>
              <label htmlFor="inv-acc" className="block font-mono-label text-[10px] uppercase">
                POTONG AKUN (OPSIONAL)
              </label>
              <select
                id="inv-acc"
                value={invAcc}
                onChange={(e) => setInvAcc(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2 font-ui text-base"
              >
                <option value="">Tanpa Potong Akun (Aset Lama)</option>
                {activeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 pt-2 border-t border-ink-black/20">
            <div>
              <label htmlFor="inv-provider" className="block font-mono-label text-[10px] uppercase">
                API PANTAU HARGA LIVE
              </label>
              <select
                id="inv-provider"
                value={invProvider}
                onChange={(e) => setInvProvider(e.target.value as MarketProvider)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2 font-ui text-base"
              >
                {Object.entries(MARKET_PROVIDER_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="inv-ticker" className="block font-mono-label text-[10px] uppercase">
                KODE TICKER / SIMBOL
              </label>
              <input
                id="inv-ticker"
                type="text"
                disabled={invProvider === "manual"}
                value={invTicker}
                onChange={(e) => setInvTicker(e.target.value)}
                placeholder={tickerPlaceholder(invProvider)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2 font-ui text-base disabled:opacity-45"
              />
            </div>

            <div>
              <label htmlFor="inv-units" className="block font-mono-label text-[10px] uppercase">
                JUMLAH UNIT ({unitHint(invType)})
              </label>
              <input
                id="inv-units"
                type="text"
                inputMode="decimal"
                value={invUnits}
                onChange={(e) => setInvUnits(e.target.value)}
                placeholder="Contoh: 1000 atau 5.5"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2 font-ui text-base"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <input
              type="text"
              value={invNotes}
              onChange={(e) => setInvNotes(e.target.value)}
              placeholder="Catatan opsional (strategi DCA, broker, dll.)"
              className="w-full sm:flex-1 rounded-[25px] border border-ink-black px-4 py-2 font-ui text-base"
            />
            <button
              type="submit"
              className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-6 py-2.5 font-ui text-sm font-medium uppercase tracking-[0.1em] cursor-pointer"
            >
              <Plus size={15} strokeWidth={1.75} /> SIMPAN ASET
            </button>
          </div>
        </form>
      )}

      {/* Live External Market Price Movement Monitor */}
      <section className="rounded-[25px] border border-ink-black bg-paper-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono-label text-[10px] uppercase tracking-[0.18em] flex items-center gap-1.5">
              <Activity size={13} strokeWidth={1.5} aria-hidden="true" />
              PERGERAKAN HARGA PASAR (API EKSTERNAL)
              {syncedAt && (
                <span className="opacity-70">
                  · UPDATE {new Date(syncedAt).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}
                </span>
              )}
            </p>
            <h2 className="mt-0.5 font-ui text-2xl font-bold uppercase">
              MONITOR HARGA LIVE
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex rounded-[25px] border border-ink-black p-0.5"
              role="group"
              aria-label="Rentang grafik harga pasar"
            >
              {(
                [
                  { id: "7d", label: "7H" },
                  { id: "1mo", label: "1B" },
                  { id: "3mo", label: "3B" },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setRange(r.id);
                    void fetchLivePrices(r.id, false);
                  }}
                  aria-pressed={range === r.id}
                  className={`rounded-[25px] px-3 py-1 font-mono-label text-[10px] uppercase cursor-pointer transition-colors ${
                    range === r.id
                      ? "bg-eclipse-green text-ink-black font-bold"
                      : "bg-transparent text-ink-black"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            {trackedInvestments.some((i) => i.units && quotes[i.id]?.priceIdr) && (
              <button
                type="button"
                onClick={() => void applyAllLiveValuations()}
                className="inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-3.5 py-1.5 font-mono-label text-[10px] uppercase tracking-[0.12em] cursor-pointer"
              >
                <Check size={12} strokeWidth={1.75} /> TERAPKAN SEMUA KE NILAI PASAR
              </button>
            )}
          </div>
        </div>

        {trackedInvestments.length === 0 ? (
          <div className="rounded-[25px] border border-dashed border-ink-black p-6 text-center space-y-2">
            <p className="font-ui text-lg font-bold">
              Belum ada aset yang dihubungkan ke API pasar.
            </p>
            <p className="font-ui text-base opacity-80">
              Klik tombol <strong>API &amp; TICKER</strong> pada kartu aset di bawah untuk menghubungkan ke Yahoo Finance (Saham IDX/US), CoinGecko, Indodax, Emas Spot, atau n8n Custom API.
            </p>
          </div>
        ) : (
          <>
            {/* Selectable Asset Ticker Pills (horizontal scroll on narrow mobile) */}
            <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
              {trackedInvestments.map((inv) => {
                const q = quotes[inv.id];
                const isSelected = activeChartAsset?.id === inv.id;
                const change = q?.dayChangePct;
                return (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => setSelectedChartId(inv.id)}
                    aria-pressed={isSelected}
                    className={`compact-chip-btn shrink-0 inline-flex items-center gap-2 rounded-[25px] border border-ink-black px-3.5 py-1.5 font-mono-label text-[10px] sm:text-[11px] uppercase cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-eclipse-green text-ink-black font-bold"
                        : "bg-paper-white text-ink-black hover:bg-eclipse-green/35"
                    }`}
                  >
                    <span>{inv.ticker || inv.name}</span>
                    {q && !q.error && q.priceIdr > 0 && (
                      <span className="opacity-85">
                        {formatMoney(q.priceIdr)}
                        {change !== null && change !== undefined
                          ? ` (${change >= 0 ? "+" : ""}${change}%)`
                          : ""}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {activeChartAsset && (
              <div className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-5 space-y-4 min-w-0">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono-label text-[10px] uppercase tracking-[0.14em] break-words">
                      {MARKET_PROVIDER_LABELS[activeChartAsset.market_provider ?? "manual"]} ·{" "}
                      {activeQuote?.resolvedSymbol ?? activeChartAsset.ticker}
                    </p>
                    <h3 className="mt-0.5 font-ui text-xl font-bold break-words">
                      {activeChartAsset.name}
                    </h3>
                  </div>

                  {activeQuote && !activeQuote.error && activeQuote.priceIdr > 0 ? (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
                      <div className="text-left sm:text-right">
                        <p className="font-ui text-2xl font-bold leading-none">
                          {formatMoney(activeQuote.priceIdr)}
                          <span className="ml-1 font-mono-label text-[10px] font-normal uppercase opacity-75">
                            / {unitHint(activeChartAsset.asset_type).split(" ")[0]}
                          </span>
                        </p>
                        <p className="mt-1 font-mono-label text-[10px] uppercase flex items-center justify-start sm:justify-end gap-1">
                          {(activeQuote.rangeChangePct ?? activeQuote.dayChangePct ?? 0) >= 0 ? (
                            <TrendingUp size={12} strokeWidth={1.75} />
                          ) : (
                            <TrendingDown size={12} strokeWidth={1.75} />
                          )}
                          {activeQuote.dayChangePct !== null
                            ? `24J: ${activeQuote.dayChangePct >= 0 ? "+" : ""}${activeQuote.dayChangePct}%`
                            : ""}
                          {activeQuote.rangeChangePct !== null
                            ? ` · ${range.toUpperCase()}: ${activeQuote.rangeChangePct >= 0 ? "+" : ""}${activeQuote.rangeChangePct}%`
                            : ""}
                        </p>
                      </div>

                      {activeEstimatedValue !== null && (
                        <button
                          type="button"
                          onClick={() => void applyLiveValuation(activeChartAsset)}
                          className="w-full sm:w-auto rounded-[25px] border border-ink-black bg-eclipse-green px-3.5 py-2 font-mono-label text-[10px] uppercase cursor-pointer"
                        >
                          TERAPKAN {formatMoney(activeEstimatedValue)}
                        </button>
                      )}
                    </div>
                  ) : activeQuote?.error ? (
                    <span className="rounded-[25px] border border-dashed border-ink-black px-3 py-1 font-mono-label text-[10px] uppercase">
                      {activeQuote.error}
                    </span>
                  ) : (
                    <span className="font-mono-label text-[10px] uppercase opacity-70">
                      {syncing ? "MENGAMBIL DATA PASAR..." : "KLIK SYNC HARGA LIVE"}
                    </span>
                  )}
                </div>

                {activeQuote && activeQuote.history.length > 1 ? (
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={activeQuote.history}
                        margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#a1fea0" stopOpacity={0.65} />
                            <stop offset="95%" stopColor="#a1fea0" stopOpacity={0.05} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          stroke="var(--color-ink-black)"
                          strokeDasharray="3 3"
                          strokeOpacity={0.18}
                          vertical={false}
                        />
                        <XAxis
                          dataKey="date"
                          stroke="var(--color-ink-black)"
                          tick={{
                            fill: "var(--color-ink-black)",
                            fontSize: 10,
                            fontFamily: "var(--font-mono-label)",
                          }}
                          tickLine={false}
                          tickFormatter={(d: string) => (d.length >= 10 ? d.slice(5) : d)}
                        />
                        <YAxis
                          stroke="var(--color-ink-black)"
                          domain={["auto", "auto"]}
                          tick={{
                            fill: "var(--color-ink-black)",
                            fontSize: 10,
                            fontFamily: "var(--font-mono-label)",
                          }}
                          tickLine={false}
                          width={60}
                          tickFormatter={(v: number) =>
                            privacyMode
                              ? "•••"
                              : v >= 1_000_000_000
                                ? `${(v / 1_000_000_000).toFixed(1)}M`
                                : v >= 1_000_000
                                  ? `${(v / 1_000_000).toFixed(1)}jt`
                                  : v >= 1_000
                                    ? `${Math.round(v / 1_000)}rb`
                                    : String(v)
                          }
                        />
                        <Tooltip
                          content={({ active, payload, label }) => {
                            if (!active || !payload?.length) return null;
                            const val = Number(payload[0]?.value ?? 0);
                            return (
                              <div className="rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2 text-ink-black">
                                <p className="font-mono-label text-[10px] uppercase">
                                  {label}
                                </p>
                                <p className="font-ui text-base font-bold">
                                  {formatMoney(val)}
                                </p>
                              </div>
                            );
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="priceIdr"
                          stroke="var(--color-ink-black)"
                          strokeWidth={2}
                          fill={`url(#${areaGradId})`}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="flex h-36 items-center justify-center rounded-[25px] border border-dashed border-ink-black/50 p-4 text-center font-ui text-base opacity-80">
                    {syncing
                      ? "Mengambil riwayat pergerakan harga dari API eksternal..."
                      : activeQuote?.error
                        ? activeQuote.error
                        : "Klik SYNC HARGA LIVE untuk melihat grafik pergerakan harga."}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {/* Portfolio Allocation & Performance Charts */}
      <InvestmentPortfolioCharts investments={investments} />

      {/* Inline Transaction Form (Buy / Sell / Valuation Update) */}
      {txInvId && (
        <form
          onSubmit={handleRecordInvTx}
          className="rounded-[25px] border-2 border-ink-black bg-eclipse-green p-5 grid grid-cols-1 gap-4 md:grid-cols-4 items-end"
        >
          <div>
            <label className="block font-mono-label text-[10px] uppercase">
              AKSI ({investments.find((i) => i.id === txInvId)?.name})
            </label>
            <select
              value={txInvAction}
              onChange={(e) => setTxInvAction(e.target.value as InvestmentActionType)}
              className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2 font-ui text-base"
            >
              <option value="buy">Beli / Top-Up</option>
              <option value="sell">Jual / Cairkan</option>
              <option value="valuation_update">Update Nilai Pasar Kini</option>
            </select>
          </div>
          <div>
            <label className="block font-mono-label text-[10px] uppercase">
              {txInvAction === "valuation_update"
                ? "NILAI PASAR TERBARU (IDR)"
                : "NOMINAL TRANSAKSI (IDR)"}
            </label>
            <RupiahInput
              required
              value={txInvAmt}
              onValueChange={setTxInvAmt}
              placeholder="500.000"
              className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2 font-ui text-base font-bold"
            />
          </div>
          {txInvAction !== "valuation_update" && (
            <div>
              <label className="block font-mono-label text-[10px] uppercase">
                AKUN KAS TERKAIT
              </label>
              <select
                value={txInvAcc}
                onChange={(e) => setTxInvAcc(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2 font-ui text-base"
              >
                <option value="">Tanpa Mutasi Kas</option>
                {activeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 rounded-[25px] border border-ink-black bg-ink-black text-paper-white py-2 font-ui text-sm uppercase cursor-pointer"
            >
              SIMPAN
            </button>
            <button
              type="button"
              onClick={() => setTxInvId(null)}
              className="rounded-[25px] border border-ink-black bg-paper-white px-4 py-2 font-ui text-sm uppercase cursor-pointer"
            >
              BATAL
            </button>
          </div>
        </form>
      )}

      {/* Inline Market API & Ticker Config Editor */}
      {apiEditId && (
        <form
          onSubmit={handleSaveApiConfig}
          className="rounded-[25px] border-2 border-ink-black bg-paper-white p-5 grid grid-cols-1 gap-4 md:grid-cols-4 items-end"
        >
          <div>
            <label className="block font-mono-label text-[10px] uppercase">
              PROVIDER API ({investments.find((i) => i.id === apiEditId)?.name})
            </label>
            <select
              value={editProvider}
              onChange={(e) => setEditProvider(e.target.value as MarketProvider)}
              className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2 font-ui text-base"
            >
              {Object.entries(MARKET_PROVIDER_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-mono-label text-[10px] uppercase">
              TICKER / SIMBOL
            </label>
            <input
              type="text"
              disabled={editProvider === "manual"}
              value={editTicker}
              onChange={(e) => setEditTicker(e.target.value)}
              placeholder={tickerPlaceholder(editProvider)}
              className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2 font-ui text-base disabled:opacity-45"
            />
          </div>

          <div>
            <label className="block font-mono-label text-[10px] uppercase">
              JUMLAH UNIT / LEMBAR / GRAM
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={editUnits}
              onChange={(e) => setEditUnits(e.target.value)}
              placeholder="Contoh: 1600 atau 6"
              className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2 font-ui text-base"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 rounded-[25px] border border-ink-black bg-eclipse-green py-2 font-ui text-sm font-medium uppercase cursor-pointer"
            >
              SIMPAN API
            </button>
            <button
              type="button"
              onClick={() => setApiEditId(null)}
              className="rounded-[25px] border border-ink-black bg-paper-white px-4 py-2 font-ui text-sm uppercase cursor-pointer"
            >
              BATAL
            </button>
          </div>
        </form>
      )}

      {/* Asset Cards Grid */}
      {investments.length === 0 ? (
        <div className="rounded-[25px] border border-dashed border-ink-black p-10 text-center">
          <p className="font-ui text-lg">
            Belum ada aset investasi. Klik <strong>TAMBAH ASET</strong> untuk mulai mencatat portofolio.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {investments.map((inv) => {
            const pnl = inv.current_value - inv.cost_basis;
            const pnlPct =
              inv.cost_basis > 0
                ? ((pnl / inv.cost_basis) * 100).toFixed(1)
                : "0.0";
            const q = quotes[inv.id];
            const liveEstimate =
              q && !q.error && q.priceIdr > 0 && inv.units
                ? Math.round(q.priceIdr * inv.units)
                : null;

            return (
              <article
                key={inv.id}
                className="rounded-[25px] border border-ink-black bg-paper-white p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
                        {ASSET_TYPE_LABELS[inv.asset_type]}
                      </span>
                      {inv.market_provider && inv.market_provider !== "manual" && (
                        <span className="rounded-[25px] border border-ink-black bg-eclipse-green px-2 py-0.5 font-mono-label text-[9px] uppercase">
                          {inv.ticker || "LIVE"}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void removeInvestment(inv.id)}
                      aria-label={`Hapus ${inv.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[25px] border border-transparent hover:border-ink-black hover:bg-ink-black hover:text-paper-white cursor-pointer"
                    >
                      <Trash2 size={13} strokeWidth={1.5} />
                    </button>
                  </div>

                  <h3 className="mt-2 font-ui text-2xl font-bold leading-snug">
                    {inv.name}
                  </h3>

                  <p className="mt-2 font-ui text-3xl font-bold leading-none">
                    {formatMoney(inv.current_value)}
                  </p>
                  <p className="mt-1.5 font-mono-label text-[10px] uppercase opacity-80">
                    MODAL {formatMoney(inv.cost_basis)} · {pnl >= 0 ? "+" : ""}
                    {pnlPct}%
                    {inv.units ? ` · ${inv.units} ${unitHint(inv.asset_type).split(" ")[0]}` : ""}
                  </p>

                  {q && !q.error && q.priceIdr > 0 && (
                    <div className="mt-3 rounded-[20px] border border-ink-black/40 px-3 py-2 font-mono-label text-[10px] uppercase flex flex-wrap items-center justify-between gap-2">
                      <span>
                        LIVE: <strong>{formatMoney(q.priceIdr)}</strong>
                        {q.dayChangePct !== null
                          ? ` (${q.dayChangePct >= 0 ? "+" : ""}${q.dayChangePct}%)`
                          : ""}
                      </span>
                      {liveEstimate !== null && (
                        <button
                          type="button"
                          onClick={() => void applyLiveValuation(inv)}
                          className="compact-chip-btn underline underline-offset-4 font-bold cursor-pointer"
                        >
                          SYNC ({formatMoney(liveEstimate)})
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTxInvId(inv.id);
                      setTxInvAction("buy");
                      setApiEditId(null);
                    }}
                    className="flex-1 rounded-[25px] border border-ink-black bg-eclipse-green py-2 font-ui text-xs font-medium uppercase tracking-[0.1em] cursor-pointer"
                  >
                    TOP-UP / JUAL
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      openApiEditor(inv);
                      setTxInvId(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-[25px] border border-ink-black bg-paper-white px-3 py-2 font-mono-label text-[10px] uppercase hover:bg-eclipse-green cursor-pointer"
                  >
                    <Link2 size={12} strokeWidth={1.5} /> API
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Collapsible External API Guide */}
      <details className="rounded-[25px] border border-ink-black bg-paper-white px-5 py-4">
        <summary className="cursor-pointer font-mono-label text-[11px] uppercase tracking-[0.16em]">
          PANDUAN KONEKSI API PASAR EKSTERNAL (GRATIS &amp; CUSTOM N8N)
        </summary>
        <div className="mt-3 space-y-2 font-ui text-base">
          <p>
            <strong>1. Saham IDX &amp; US (Yahoo Finance — Gratis, Tanpa API Key):</strong> Pilih provider <code>YAHOO FINANCE</code> lalu isi ticker seperti <code>BBCA.JK</code>, <code>BBRI.JK</code>, <code>TLKM.JK</code>, atau saham US seperti <code>AAPL</code>, <code>NVDA</code>, <code>VOO</code> (otomatis dikonversi ke Rupiah).
          </p>
          <p>
            <strong>2. Kripto (CoinGecko / Indodax — Gratis):</strong> Pilih <code>COINGECKO</code> atau <code>INDODAX</code> lalu isi <code>BTC</code>, <code>ETH</code>, <code>SOL</code>, atau <code>USDT</code>.
          </p>
          <p>
            <strong>3. Emas (Spot IDR/Gram — Gratis):</strong> Pilih <code>EMAS SPOT (IDR/GR)</code> dan isi jumlah <strong>gram</strong> milikmu agar estimasi nilai pasar langsung terhitung otomatis.
          </p>
          <p>
            <strong>4. Custom API / Reksa Dana / Broker via n8n:</strong> Untuk sumber lain (mis. NAB Bibit/Bareksa, Finnhub, Alpha Vantage), set <code>N8N_MARKET_WEBHOOK_URL</code> di <code>.env.local</code> agar workflow n8n mengembalikan JSON <code>{`{ "price_idr": 1500, "change_pct": 0.4, "history": [...] }`}</code>, lalu pilih provider <code>CUSTOM API (N8N)</code>.
          </p>
        </div>
      </details>
    </div>
  );
}
