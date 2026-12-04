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
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";
import { FormModal } from "./FormModal";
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
  const [createSaving, setCreateSaving] = useState(false);

  // Transaction (Buy / Sell / Valuation Update) form
  const [txInvId, setTxInvId] = useState<string | null>(null);
  const [txInvAction, setTxInvAction] = useState<InvestmentActionType>("buy");
  const [txInvAmt, setTxInvAmt] = useState("");
  const [txInvAcc, setTxInvAcc] = useState(activeAccounts[0]?.id ?? "");
  const [txSaving, setTxSaving] = useState(false);

  // Edit market API / ticker config
  const [apiEditId, setApiEditId] = useState<string | null>(null);
  const [editProvider, setEditProvider] = useState<MarketProvider>("manual");
  const [editTicker, setEditTicker] = useState("");
  const [editUnits, setEditUnits] = useState("");
  const [apiSaving, setApiSaving] = useState(false);
  const [deletingInv, setDeletingInv] = useState<Investment | null>(null);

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
    if (createSaving) return;
    const num = Number(invAmount.replace(/[^\d]/g, "") || "0");
    const parsedUnits = invUnits.trim()
      ? Number(invUnits.replace(",", "."))
      : null;
    if (!invName.trim()) return;

    setCreateSaving(true);
    try {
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
    } finally {
      setCreateSaving(false);
    }
  };

  const handleRecordInvTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txInvId || txSaving) return;
    const num = Number(txInvAmt.replace(/[^\d]/g, ""));
    if (num <= 0) return;

    setTxSaving(true);
    try {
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
    } finally {
      setTxSaving(false);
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
    if (!apiEditId || apiSaving) return;
    const parsedUnits = editUnits.trim()
      ? Number(editUnits.replace(",", "."))
      : null;

    setApiSaving(true);
    try {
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
    } finally {
      setApiSaving(false);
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
          <p className="font-ui text-xs font-medium opacity-65">
            Portofolio &amp; pantau pasar live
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
            className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-paper-white px-3.5 sm:px-4 py-2 font-ui text-xs font-medium text-ink-black hover:bg-eclipse-green transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              size={14}
              strokeWidth={1.5}
              className={syncing ? "animate-spin" : ""}
              aria-hidden="true"
            />
            {syncing ? "Memuat..." : "Sync Live"}
          </button>

          <button
            type="button"
            onClick={() => setShowCreateForm(true)}
            className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-4 sm:px-5 py-2 font-ui text-sm font-semibold text-ink-black cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000]"
          >
            <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
            Tambah Aset
          </button>
        </div>
      </div>

      {/* Compact 3-Stat KPI Strip (2+1 on mobile, 3-col on sm+) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="col-span-2 sm:col-span-1 rounded-[25px] border border-ink-black bg-eclipse-green p-4 sm:p-5 min-w-0">
          <p className="font-ui text-xs font-medium opacity-80">
            Nilai Pasar Portofolio
          </p>
          <p className="mt-1.5 font-ui text-2xl sm:text-3xl font-bold leading-none break-words">
            {formatMoney(totals.value)}
          </p>
          <p className="mt-1.5 font-ui text-xs opacity-75">
            {investments.length} aset · {trackedInvestments.length} API live
          </p>
        </div>

        <div className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-5 min-w-0">
          <p className="font-ui text-xs font-medium opacity-70">
            Total Modal
          </p>
          <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none break-words">
            {formatMoney(totals.cost)}
          </p>
          <p className="mt-1.5 font-ui text-xs opacity-65">
            Cost basis
          </p>
        </div>

        <div className="rounded-[25px] border border-ink-black bg-ink-black p-4 sm:p-5 text-paper-white min-w-0">
          <p className="font-ui text-xs font-medium opacity-75">
            Profit / Loss
          </p>
          <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none break-words">
            {totals.profit >= 0 ? "+" : ""}
            {formatMoney(totals.profit)}
          </p>
          <p className="mt-1.5 font-ui text-xs opacity-75">
            {totals.profit >= 0 ? "+" : ""}
            {totals.profitPct}%
          </p>
        </div>
      </section>

      {/* Add Asset Modal */}
      <FormModal
        open={showCreateForm}
        onClose={() => {
          if (!createSaving) setShowCreateForm(false);
        }}
        title="Tambah Aset Investasi"
        subtitle="Catat saham, reksa dana, emas, kripto, atau instrumen lainnya."
        size="lg"
        busy={createSaving}
      >
        <form onSubmit={handleCreateInvestment} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="inv-name" className="block font-ui text-xs font-medium opacity-75">
                Nama Aset
              </label>
              <input
                id="inv-name"
                type="text"
                required
                autoFocus
                value={invName}
                onChange={(e) => setInvName(e.target.value)}
                placeholder="Contoh: Saham BBCA / Bitcoin"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>

            <div>
              <label htmlFor="inv-type" className="block font-ui text-xs font-medium opacity-75">
                Kelas Aset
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
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
              >
                {Object.entries(ASSET_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="inv-amt" className="block font-ui text-xs font-medium opacity-75">
                Modal Awal (IDR)
              </label>
              <RupiahInput
                id="inv-amt"
                allowZero
                value={invAmount}
                onValueChange={setInvAmount}
                placeholder="5.000.000"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base font-bold"
              />
            </div>

            <div>
              <label htmlFor="inv-acc" className="block font-ui text-xs font-medium opacity-75">
                Potong Akun (Opsional)
              </label>
              <select
                id="inv-acc"
                value={invAcc}
                onChange={(e) => setInvAcc(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 pt-3 border-t border-ink-black/15">
            <div>
              <label htmlFor="inv-provider" className="block font-ui text-xs font-medium opacity-75">
                API Pantau Harga Live
              </label>
              <select
                id="inv-provider"
                value={invProvider}
                onChange={(e) => setInvProvider(e.target.value as MarketProvider)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
              >
                {Object.entries(MARKET_PROVIDER_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="inv-ticker" className="block font-ui text-xs font-medium opacity-75">
                Kode Ticker / Simbol
              </label>
              <input
                id="inv-ticker"
                type="text"
                disabled={invProvider === "manual"}
                value={invTicker}
                onChange={(e) => setInvTicker(e.target.value)}
                placeholder={tickerPlaceholder(invProvider)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base disabled:opacity-45"
              />
            </div>

            <div>
              <label htmlFor="inv-units" className="block font-ui text-xs font-medium opacity-75">
                Jumlah Unit ({unitHint(invType)})
              </label>
              <input
                id="inv-units"
                type="text"
                inputMode="decimal"
                value={invUnits}
                onChange={(e) => setInvUnits(e.target.value)}
                placeholder="Contoh: 1000 atau 5.5"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>
          </div>

          <div>
            <label htmlFor="inv-notes" className="block font-ui text-xs font-medium opacity-75">
              Catatan (Opsional)
            </label>
            <input
              id="inv-notes"
              type="text"
              value={invNotes}
              onChange={(e) => setInvNotes(e.target.value)}
              placeholder="Strategi DCA, broker, dll."
              className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={createSaving}
              onClick={() => setShowCreateForm(false)}
              className="rounded-[25px] border border-ink-black bg-paper-white px-5 py-2.5 font-ui text-sm font-medium cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={createSaving}
              className="inline-flex items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-6 py-2.5 font-ui text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              <Plus size={15} strokeWidth={1.75} />
              {createSaving ? "Menyimpan..." : "Simpan Aset"}
            </button>
          </div>
        </form>
      </FormModal>

      {/* Live External Market Price Movement Monitor */}
      <section className="rounded-[25px] border border-ink-black bg-paper-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-ui text-xs font-medium opacity-65 flex items-center gap-1.5">
              <Activity size={13} strokeWidth={1.5} aria-hidden="true" />
              Pergerakan harga pasar (API eksternal)
              {syncedAt && (
                <span className="opacity-70">
                  · Update {new Date(syncedAt).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}
                </span>
              )}
            </p>
            <h2 className="mt-0.5 font-display text-2xl font-bold tracking-tight">
              Monitor Harga Live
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
                  { id: "7d", label: "7h" },
                  { id: "1mo", label: "1b" },
                  { id: "3mo", label: "3b" },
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
                  className={`rounded-[25px] px-3 py-1 font-ui text-xs font-medium cursor-pointer transition-colors ${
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
                className="inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-3.5 py-1.5 font-ui text-xs font-medium cursor-pointer"
              >
                <Check size={12} strokeWidth={1.75} /> Terapkan Semua ke Nilai Pasar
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
              Klik tombol <strong>API</strong> pada kartu aset di bawah untuk menghubungkan ke Yahoo Finance (Saham IDX/US), CoinGecko, Indodax, Emas Spot, atau n8n Custom API.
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
                    className={`compact-chip-btn shrink-0 inline-flex items-center gap-2 rounded-[25px] border border-ink-black px-3.5 py-1.5 font-ui text-xs font-medium cursor-pointer transition-colors ${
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
                    <p className="font-ui text-xs opacity-65 break-words">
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
                          <span className="ml-1 font-ui text-xs font-normal opacity-75">
                            / {unitHint(activeChartAsset.asset_type).split(" ")[0]}
                          </span>
                        </p>
                        <p className="mt-1 font-ui text-xs opacity-75 flex items-center justify-start sm:justify-end gap-1">
                          {(activeQuote.rangeChangePct ?? activeQuote.dayChangePct ?? 0) >= 0 ? (
                            <TrendingUp size={12} strokeWidth={1.75} />
                          ) : (
                            <TrendingDown size={12} strokeWidth={1.75} />
                          )}
                          {activeQuote.dayChangePct !== null
                            ? `24j: ${activeQuote.dayChangePct >= 0 ? "+" : ""}${activeQuote.dayChangePct}%`
                            : ""}
                          {activeQuote.rangeChangePct !== null
                            ? ` · ${range}: ${activeQuote.rangeChangePct >= 0 ? "+" : ""}${activeQuote.rangeChangePct}%`
                            : ""}
                        </p>
                      </div>

                      {activeEstimatedValue !== null && (
                        <button
                          type="button"
                          onClick={() => void applyLiveValuation(activeChartAsset)}
                          className="w-full sm:w-auto rounded-[25px] border border-ink-black bg-eclipse-green px-3.5 py-2 font-ui text-xs font-semibold cursor-pointer"
                        >
                          Terapkan {formatMoney(activeEstimatedValue)}
                        </button>
                      )}
                    </div>
                  ) : activeQuote?.error ? (
                    <span className="rounded-[25px] border border-dashed border-ink-black px-3 py-1 font-ui text-xs">
                      {activeQuote.error}
                    </span>
                  ) : (
                    <span className="font-ui text-xs opacity-70">
                      {syncing ? "Mengambil data pasar..." : "Klik Sync Live"}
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
                                <p className="font-ui text-xs opacity-70">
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
                        : "Klik Sync Live untuk melihat grafik pergerakan harga."}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {/* Portfolio Allocation & Performance Charts */}
      <InvestmentPortfolioCharts investments={investments} />

      {/* Transaction Modal (Buy / Sell / Valuation Update) */}
      <FormModal
        open={Boolean(txInvId)}
        onClose={() => {
          if (!txSaving) setTxInvId(null);
        }}
        title="Mutasi & Valuasi Aset"
        subtitle={investments.find((i) => i.id === txInvId)?.name}
        size="md"
        busy={txSaving}
      >
        {txInvId && (
          <form onSubmit={handleRecordInvTx} className="space-y-4">
            <div>
              <label
                htmlFor="inv-tx-action"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Jenis Aksi
              </label>
              <select
                id="inv-tx-action"
                value={txInvAction}
                onChange={(e) => setTxInvAction(e.target.value as InvestmentActionType)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
              >
                <option value="buy">Beli / Top-Up</option>
                <option value="sell">Jual / Cairkan</option>
                <option value="valuation_update">Update Nilai Pasar Kini</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="inv-tx-amt"
                className="block font-ui text-xs font-medium opacity-75"
              >
                {txInvAction === "valuation_update"
                  ? "Nilai Pasar Terbaru (IDR)"
                  : "Nominal Transaksi (IDR)"}
              </label>
              <RupiahInput
                id="inv-tx-amt"
                required
                autoFocus
                value={txInvAmt}
                onValueChange={setTxInvAmt}
                placeholder="500.000"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-xl font-bold"
              />
            </div>
            {txInvAction !== "valuation_update" && (
              <div>
                <label
                  htmlFor="inv-tx-acc"
                  className="block font-ui text-xs font-medium opacity-75"
                >
                  Akun Kas Terkait
                </label>
                <select
                  id="inv-tx-acc"
                  value={txInvAcc}
                  onChange={(e) => setTxInvAcc(e.target.value)}
                  className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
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
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={txSaving}
                onClick={() => setTxInvId(null)}
                className="rounded-[25px] border border-ink-black bg-paper-white px-5 py-2.5 font-ui text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={txSaving}
                className="rounded-[25px] border border-ink-black bg-eclipse-green text-ink-black px-6 py-2.5 font-ui text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {txSaving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        )}
      </FormModal>

      {/* Market API & Ticker Config Modal */}
      <FormModal
        open={Boolean(apiEditId)}
        onClose={() => {
          if (!apiSaving) setApiEditId(null);
        }}
        title="Konfigurasi API Harga Live"
        subtitle={investments.find((i) => i.id === apiEditId)?.name}
        size="md"
        busy={apiSaving}
      >
        {apiEditId && (
          <form onSubmit={handleSaveApiConfig} className="space-y-4">
            <div>
              <label
                htmlFor="inv-api-provider"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Provider API
              </label>
              <select
                id="inv-api-provider"
                value={editProvider}
                onChange={(e) => setEditProvider(e.target.value as MarketProvider)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
              >
                {Object.entries(MARKET_PROVIDER_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="inv-api-ticker"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Ticker / Simbol
              </label>
              <input
                id="inv-api-ticker"
                type="text"
                disabled={editProvider === "manual"}
                value={editTicker}
                onChange={(e) => setEditTicker(e.target.value)}
                placeholder={tickerPlaceholder(editProvider)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base disabled:opacity-45"
              />
            </div>

            <div>
              <label
                htmlFor="inv-api-units"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Jumlah Unit / Lembar / Gram
              </label>
              <input
                id="inv-api-units"
                type="text"
                inputMode="decimal"
                value={editUnits}
                onChange={(e) => setEditUnits(e.target.value)}
                placeholder="Contoh: 1600 atau 6"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={apiSaving}
                onClick={() => setApiEditId(null)}
                className="rounded-[25px] border border-ink-black bg-paper-white px-5 py-2.5 font-ui text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={apiSaving}
                className="rounded-[25px] border border-ink-black bg-eclipse-green px-6 py-2.5 font-ui text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {apiSaving ? "Menyimpan..." : "Simpan API"}
              </button>
            </div>
          </form>
        )}
      </FormModal>

      {/* Asset Cards Grid */}
      {investments.length === 0 ? (
        <div className="rounded-[25px] border border-dashed border-ink-black p-10 text-center">
          <p className="font-ui text-lg">
            Belum ada aset investasi. Klik <strong>Tambah Aset</strong> untuk mulai mencatat portofolio.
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
                      <span className="font-ui text-xs font-medium opacity-70">
                        {ASSET_TYPE_LABELS[inv.asset_type]}
                      </span>
                      {inv.market_provider && inv.market_provider !== "manual" && (
                        <span className="rounded-[25px] border border-ink-black bg-eclipse-green px-2 py-0.5 font-mono-label text-[10px]">
                          {inv.ticker || "Live"}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeletingInv(inv)}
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
                  <p className="mt-1.5 font-ui text-xs opacity-75">
                    Modal {formatMoney(inv.cost_basis)} · {pnl >= 0 ? "+" : ""}
                    {pnlPct}%
                    {inv.units ? ` · ${inv.units} ${unitHint(inv.asset_type).split(" ")[0]}` : ""}
                  </p>

                  {q && !q.error && q.priceIdr > 0 && (
                    <div className="mt-3 rounded-[20px] border border-ink-black/40 px-3 py-2 font-ui text-xs flex flex-wrap items-center justify-between gap-2">
                      <span>
                        Live: <strong>{formatMoney(q.priceIdr)}</strong>
                        {q.dayChangePct !== null
                          ? ` (${q.dayChangePct >= 0 ? "+" : ""}${q.dayChangePct}%)`
                          : ""}
                      </span>
                      {liveEstimate !== null && (
                        <button
                          type="button"
                          onClick={() => void applyLiveValuation(inv)}
                          className="compact-chip-btn underline underline-offset-4 font-semibold cursor-pointer"
                        >
                          Sync ({formatMoney(liveEstimate)})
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
                    className="flex-1 rounded-[25px] border border-ink-black bg-eclipse-green py-2 font-ui text-xs font-semibold cursor-pointer"
                  >
                    Top-Up / Jual
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      openApiEditor(inv);
                      setTxInvId(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-[25px] border border-ink-black bg-paper-white px-3 py-2 font-ui text-xs font-medium hover:bg-eclipse-green cursor-pointer"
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
        <summary className="cursor-pointer font-ui text-xs font-semibold">
          Panduan Koneksi API Pasar Eksternal (Gratis &amp; Custom n8n)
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

      <ConfirmDeleteModal
        open={Boolean(deletingInv)}
        onClose={() => setDeletingInv(null)}
        onConfirm={async () => {
          if (deletingInv) {
            await removeInvestment(deletingInv.id);
          }
        }}
        title="Hapus Aset Investasi?"
        itemName={
          deletingInv
            ? `${deletingInv.name} · ${formatMoney(deletingInv.current_value)}`
            : undefined
        }
        description="Aset ini akan dihapus dari portofolio investasimu. Riwayat mutasi di akun kas tidak berubah."
        confirmLabel="Hapus Aset"
      />
    </div>
  );
}
