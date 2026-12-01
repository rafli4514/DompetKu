"use client";

import { useState } from "react";
import { useClerk, SignOutButton, Show } from "@clerk/nextjs";
import {
  Bot,
  Check,
  Cloud,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Unplug,
  UserCog,
} from "lucide-react";
import type { TelegramLinkCode } from "@/types/finance";
import { ClerkUserAvatar } from "./ClerkUserAvatar";
import { ThemePaletteControl, ThemeThreeStateControl } from "./ThemeToggle";
import { useWorkspace } from "./WorkspaceProvider";

const RATIO_PRESETS = [
  { label: "50 / 30 / 20", needs: 50, wants: 30, savings: 20 },
  { label: "60 / 20 / 20", needs: 60, wants: 20, savings: 20 },
  { label: "40 / 30 / 30", needs: 40, wants: 30, savings: 30 },
] as const;

export function SettingsView() {
  const { openUserProfile } = useClerk();
  const {
    mode,
    profile,
    telegramLink,
    privacyMode,
    togglePrivacyMode,
    saveProfile,
    generateTelegramCode,
    updateTelegramPrefs,
    unlinkTelegram,
    simulatePreviewTelegramLink,
    notify,
  } = useWorkspace();

  const [fullName, setFullName] = useState(profile.full_name);
  const [timezone, setTimezone] = useState(profile.timezone);
  const [payday, setPayday] = useState(String(profile.payday));
  const [efMonths, setEfMonths] = useState(String(profile.emergency_fund_months));
  const [needsPct, setNeedsPct] = useState(String(profile.target_needs_pct));
  const [wantsPct, setWantsPct] = useState(String(profile.target_wants_pct));
  const [savingsPct, setSavingsPct] = useState(String(profile.target_savings_pct));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Telegram linking state
  const [activeCode, setActiveCode] = useState<TelegramLinkCode | null>(null);
  const [generatingCode, setGeneratingCode] = useState(false);

  const botUsername =
    process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || "DompetKuBot";

  const nNeeds = Math.max(0, Math.min(100, Number(needsPct) || 0));
  const nWants = Math.max(0, Math.min(100, Number(wantsPct) || 0));
  const nSavings = Math.max(0, Math.min(100, Number(savingsPct) || 0));
  const ratioSum = nNeeds + nWants + nSavings;

  const isDirty =
    fullName.trim() !== profile.full_name ||
    timezone !== profile.timezone ||
    (Number(payday) || 1) !== profile.payday ||
    (Number(efMonths) || 6) !== profile.emergency_fund_months ||
    nNeeds !== profile.target_needs_pct ||
    nWants !== profile.target_wants_pct ||
    nSavings !== profile.target_savings_pct;

  const handleReset = () => {
    setFullName(profile.full_name);
    setTimezone(profile.timezone);
    setPayday(String(profile.payday));
    setEfMonths(String(profile.emergency_fund_months));
    setNeedsPct(String(profile.target_needs_pct));
    setWantsPct(String(profile.target_wants_pct));
    setSavingsPct(String(profile.target_savings_pct));
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    if (ratioSum !== 100) {
      setError(`Total rasio saat ini ${ratioSum}%. Harus tepat 100%.`);
      return;
    }

    setSaving(true);
    const res = await saveProfile({
      full_name: fullName.trim(),
      timezone,
      payday: Math.min(28, Math.max(1, Number(payday) || 1)),
      emergency_fund_months: Math.min(24, Math.max(1, Number(efMonths) || 6)),
      target_needs_pct: nNeeds,
      target_wants_pct: nWants,
      target_savings_pct: nSavings,
    });
    setSaving(false);

    if (!res.ok) {
      setError(res.error ?? "Gagal menyimpan pengaturan.");
    }
  };

  const handleGenerateCode = async () => {
    setGeneratingCode(true);
    const codeObj = await generateTelegramCode();
    setGeneratingCode(false);
    if (codeObj) setActiveCode(codeObj);
  };

  const copyCommand = async (cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      notify(`Disalin: ${cmd}`);
    } catch {
      notify(cmd);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-label text-[10px] sm:text-[11px] uppercase tracking-[0.18em]">
            AKUN, PREFERENSI &amp; TARGET KEUANGAN
          </p>
          <h1 className="mt-1 font-display eclipse-page-title font-light">
            Pengaturan
          </h1>
        </div>

        <span className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-1.5 font-mono-label text-[10px] uppercase tracking-[0.14em]">
          <Cloud size={12} strokeWidth={1.5} aria-hidden="true" />
          {mode === "supabase" ? "CLOUD SYNC AKTIF" : "MODE PREVIEW LOKAL"}
        </span>
      </div>

      {/* Account Summary Banner */}
      <section className="rounded-[25px] border border-ink-black bg-paper-white p-5 sm:p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5 min-w-0">
          <ClerkUserAvatar />
          <div className="min-w-0">
            <p className="font-mono-label text-[10px] uppercase tracking-[0.16em] flex items-center gap-1.5">
              <ShieldCheck size={12} strokeWidth={1.5} aria-hidden="true" />
              AKUN TERVERIFIKASI
            </p>
            <p className="mt-0.5 font-ui text-xl font-bold truncate">
              {profile.full_name || "Pengguna DompetKu"}
            </p>
            {profile.email && (
              <p className="font-mono-label text-[11px] truncate opacity-80">
                {profile.email}
              </p>
            )}
          </div>
        </div>

        <Show when="signed-in">
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => openUserProfile()}
              className="inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black bg-paper-white px-4 py-2 font-mono-label text-[11px] uppercase tracking-[0.12em] text-ink-black hover:bg-eclipse-green transition-colors cursor-pointer"
            >
              <UserCog size={14} strokeWidth={1.5} aria-hidden="true" />
              KELOLA AKUN
            </button>
            <SignOutButton redirectUrl="/">
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-[100px] border border-ink-black bg-ink-black px-4 py-2 font-mono-label text-[11px] uppercase tracking-[0.12em] text-paper-white hover:bg-eclipse-green hover:text-ink-black transition-colors cursor-pointer"
              >
                <LogOut size={13} strokeWidth={1.5} aria-hidden="true" />
                KELUAR
              </button>
            </SignOutButton>
          </div>
        </Show>
      </section>

      {/* Full-Width Settings Cards */}
      <div className="w-full space-y-5 sm:space-y-6">
        {/* Profile & 50/30/20 Target */}
        <form
          onSubmit={handleSubmit}
          className="w-full rounded-[25px] border border-ink-black bg-paper-white p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-mono-label text-[10px] uppercase tracking-[0.18em] flex items-center gap-1.5">
                <SlidersHorizontal size={12} strokeWidth={1.5} aria-hidden="true" />
                PROFIL &amp; SIKLUS KEUANGAN
              </p>
              <h2 className="mt-0.5 font-ui text-2xl font-bold uppercase">
                PREFERENSI PROFIL
              </h2>
            </div>

            {isDirty && (
              <span className="rounded-[25px] border border-ink-black bg-eclipse-green px-3 py-1 font-mono-label text-[10px] uppercase tracking-[0.12em] text-ink-black">
                BELUM DISIMPAN
              </span>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-[25px] border-2 border-dashed border-ink-black p-3.5 font-ui text-base font-bold"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="set-name"
                className="block font-mono-label text-[11px] uppercase tracking-[0.14em]"
              >
                NAMA TAMPILAN
              </label>
              <input
                id="set-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base focus:outline-none focus:ring-2 focus:ring-ink-black"
              />
            </div>

            <div>
              <label
                htmlFor="set-tz"
                className="block font-mono-label text-[11px] uppercase tracking-[0.14em]"
              >
                ZONA WAKTU
              </label>
              <select
                id="set-tz"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base focus:outline-none focus:ring-2 focus:ring-ink-black"
              >
                <option value="Asia/Jakarta">WIB (Asia/Jakarta)</option>
                <option value="Asia/Makassar">WITA (Asia/Makassar)</option>
                <option value="Asia/Jayapura">WIT (Asia/Jayapura)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="set-payday"
                className="block font-mono-label text-[11px] uppercase tracking-[0.14em]"
              >
                TANGGAL GAJIAN (1–28)
              </label>
              <input
                id="set-payday"
                type="number"
                min={1}
                max={28}
                value={payday}
                onChange={(e) => setPayday(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base font-bold focus:outline-none focus:ring-2 focus:ring-ink-black"
              />
            </div>

            <div>
              <label
                htmlFor="set-ef"
                className="block font-mono-label text-[11px] uppercase tracking-[0.14em]"
              >
                TARGET DANA DARURAT (BULAN)
              </label>
              <input
                id="set-ef"
                type="number"
                min={1}
                max={24}
                value={efMonths}
                onChange={(e) => setEfMonths(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base font-bold focus:outline-none focus:ring-2 focus:ring-ink-black"
              />
            </div>
          </div>

          {/* 50/30/20 Allocation Target */}
          <div className="pt-5 border-t border-ink-black space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono-label text-[10px] uppercase tracking-[0.16em]">
                  ALOKASI PENGELUARAN IDEAL
                </p>
                <h3 className="mt-0.5 font-ui text-lg font-bold uppercase">
                  TARGET RASIO 50 / 30 / 20
                </h3>
              </div>
              <span
                className={`rounded-[25px] border border-ink-black px-3 py-1 font-mono-label text-[11px] font-bold ${
                  ratioSum === 100
                    ? "bg-eclipse-green text-ink-black"
                    : "bg-ink-black text-paper-white"
                }`}
              >
                TOTAL {ratioSum}%
              </span>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-label text-[10px] uppercase tracking-[0.14em] opacity-75">
                PRESET:
              </span>
              {RATIO_PRESETS.map((preset) => {
                const active =
                  nNeeds === preset.needs &&
                  nWants === preset.wants &&
                  nSavings === preset.savings;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setNeedsPct(String(preset.needs));
                      setWantsPct(String(preset.wants));
                      setSavingsPct(String(preset.savings));
                      setError(null);
                    }}
                    className={`compact-chip-btn rounded-[25px] border border-ink-black px-3 py-1 font-mono-label text-[10px] uppercase transition-colors cursor-pointer ${
                      active
                        ? "bg-ink-black text-paper-white"
                        : "bg-paper-white text-ink-black hover:bg-eclipse-green"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Live Proportional Bar */}
            <div
              aria-hidden="true"
              className="flex h-3 w-full overflow-hidden rounded-[100px] border border-ink-black bg-paper-white"
            >
              <div
                style={{ width: `${ratioSum > 0 ? (nNeeds / ratioSum) * 100 : 0}%` }}
                className="bg-ink-black transition-[width] duration-200"
              />
              <div
                style={{ width: `${ratioSum > 0 ? (nWants / ratioSum) * 100 : 0}%` }}
                className="border-x border-ink-black bg-paper-white transition-[width] duration-200"
              />
              <div
                style={{ width: `${ratioSum > 0 ? (nSavings / ratioSum) * 100 : 0}%` }}
                className="bg-eclipse-green transition-[width] duration-200"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-[25px] border border-ink-black p-3">
                <label
                  htmlFor="pct-needs"
                  className="flex items-center gap-1.5 font-mono-label text-[10px] uppercase tracking-[0.12em]"
                >
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-ink-black border border-ink-black" />
                  KEBUTUHAN (%)
                </label>
                <input
                  id="pct-needs"
                  type="number"
                  min={0}
                  max={100}
                  value={needsPct}
                  onChange={(e) => setNeedsPct(e.target.value)}
                  className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-1.5 font-ui text-xl font-bold focus:outline-none focus:ring-2 focus:ring-ink-black"
                />
              </div>

              <div className="rounded-[25px] border border-ink-black p-3">
                <label
                  htmlFor="pct-wants"
                  className="flex items-center gap-1.5 font-mono-label text-[10px] uppercase tracking-[0.12em]"
                >
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-paper-white border border-ink-black" />
                  KEINGINAN (%)
                </label>
                <input
                  id="pct-wants"
                  type="number"
                  min={0}
                  max={100}
                  value={wantsPct}
                  onChange={(e) => setWantsPct(e.target.value)}
                  className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-1.5 font-ui text-xl font-bold focus:outline-none focus:ring-2 focus:ring-ink-black"
                />
              </div>

              <div className="rounded-[25px] border border-ink-black p-3">
                <label
                  htmlFor="pct-savings"
                  className="flex items-center gap-1.5 font-mono-label text-[10px] uppercase tracking-[0.12em]"
                >
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-eclipse-green border border-ink-black" />
                  TABUNGAN (%)
                </label>
                <input
                  id="pct-savings"
                  type="number"
                  min={0}
                  max={100}
                  value={savingsPct}
                  onChange={(e) => setSavingsPct(e.target.value)}
                  className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-1.5 font-ui text-xl font-bold focus:outline-none focus:ring-2 focus:ring-ink-black"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            {isDirty && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-mono-label text-[11px] uppercase tracking-[0.12em] text-ink-black hover:bg-eclipse-green/40 transition-colors cursor-pointer"
              >
                <RotateCcw size={13} strokeWidth={1.5} aria-hidden="true" />
                BATALKAN
              </button>
            )}
            <button
              type="submit"
              disabled={saving || !isDirty || ratioSum !== 100}
              className="inline-flex items-center gap-2 rounded-[25px] border border-ink-black bg-eclipse-green px-6 py-2.5 font-ui text-base font-medium uppercase tracking-[0.1em] text-ink-black cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Check size={16} strokeWidth={1.75} aria-hidden="true" />
              {saving ? "MENYIMPAN..." : "SIMPAN PENGATURAN"}
            </button>
          </div>
        </form>

        {/* Appearance & Privacy Card */}
        <section className="w-full rounded-[25px] border border-ink-black bg-paper-white p-5 sm:p-6 space-y-5">
            <div>
              <p className="font-mono-label text-[10px] uppercase tracking-[0.18em]">
                TAMPILAN &amp; PRIVASI
              </p>
              <h2 className="mt-0.5 font-ui text-2xl font-bold uppercase">
                TEMA &amp; MODE WARNA
              </h2>
            </div>

            <div className="space-y-2.5">
              <p className="font-mono-label text-[10px] uppercase tracking-[0.16em] opacity-80">
                PILIH TEMA TAMPILAN
              </p>
              <ThemePaletteControl />
            </div>

            <div className="space-y-2.5 pt-4 border-t border-ink-black">
              <p className="font-mono-label text-[10px] uppercase tracking-[0.16em] opacity-80">
                MODE TERANG / GELAP
              </p>
              <ThemeThreeStateControl />
            </div>

            <div className="pt-4 border-t border-ink-black">
              <button
                type="button"
                onClick={togglePrivacyMode}
                aria-pressed={privacyMode}
                className={`flex w-full items-center justify-between gap-3 rounded-[25px] border border-ink-black px-4 py-3 text-left transition-colors cursor-pointer ${
                  privacyMode
                    ? "bg-ink-black text-paper-white"
                    : "bg-paper-white text-ink-black hover:bg-eclipse-green/35"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {privacyMode ? (
                    <EyeOff size={17} strokeWidth={1.5} aria-hidden="true" className="shrink-0" />
                  ) : (
                    <Eye size={17} strokeWidth={1.5} aria-hidden="true" className="shrink-0" />
                  )}
                  <span className="min-w-0">
                    <span className="block font-ui text-base font-bold uppercase leading-tight">
                      PRIVACY MODE
                    </span>
                    <span className="block font-mono-label text-[10px] uppercase tracking-[0.1em] opacity-80">
                      Sensor semua angka saldo (Rp ••••••)
                    </span>
                  </span>
                </span>
                <span className="shrink-0 rounded-[25px] border border-current px-2.5 py-0.5 font-mono-label text-[10px] uppercase">
                  {privacyMode ? "ON" : "OFF"}
                </span>
              </button>
            </div>
          </section>

        {/* Telegram Bot Card */}
        <section className="w-full rounded-[25px] border border-ink-black bg-paper-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-mono-label text-[10px] uppercase tracking-[0.18em] flex items-center gap-1.5">
                  <Bot size={12} strokeWidth={1.5} aria-hidden="true" />
                  OPSIONAL · OTOMASI CHAT
                </p>
                <h2 className="mt-0.5 font-ui text-2xl font-bold uppercase">
                  BOT TELEGRAM
                </h2>
              </div>
              <span
                className={`rounded-[25px] border border-ink-black px-3 py-1 font-mono-label text-[10px] uppercase ${
                  telegramLink
                    ? "bg-eclipse-green text-ink-black"
                    : "bg-paper-white text-ink-black"
                }`}
              >
                {telegramLink ? `@${telegramLink.telegram_username || "TERTAUT"}` : "BELUM TERTAUT"}
              </span>
            </div>

            <p className="font-ui text-base leading-snug">
              Catat transaksi langsung dari chat Telegram atau foto struk, plus pengingat jatuh tempo dan rekap rutin otomatis.
            </p>

            {!telegramLink ? (
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    disabled={generatingCode}
                    onClick={() => void handleGenerateCode()}
                    className="inline-flex items-center gap-2 rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-2.5 font-ui text-sm font-medium uppercase tracking-[0.1em] text-ink-black cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000] disabled:opacity-60"
                  >
                    <KeyRound size={15} strokeWidth={1.5} aria-hidden="true" />
                    {generatingCode ? "MEMBUAT KODE..." : "BUAT KODE TAUTAN"}
                  </button>

                  {mode === "preview" && (
                    <button
                      type="button"
                      onClick={() => simulatePreviewTelegramLink("teman_dompetku")}
                      className="rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-mono-label text-[10px] uppercase hover:bg-eclipse-green/40 cursor-pointer"
                    >
                      SIMULASI TERTAUT
                    </button>
                  )}
                </div>

                {activeCode && (
                  <div className="rounded-[25px] border-2 border-ink-black bg-paper-white p-4 space-y-2.5">
                    <p className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
                      KODE SEKALI PAKAI (BERLAKU 10 MENIT)
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-[25px] border border-ink-black bg-eclipse-green px-4 py-2.5">
                      <code className="font-mono-label text-lg font-bold tracking-[0.16em]">
                        /link {activeCode.code}
                      </code>
                      <button
                        type="button"
                        onClick={() => void copyCommand(`/link ${activeCode.code}`)}
                        className="inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black bg-paper-white px-3 py-1 font-mono-label text-[10px] uppercase cursor-pointer"
                      >
                        <Copy size={12} strokeWidth={1.5} aria-hidden="true" /> SALIN
                      </button>
                    </div>
                    <p className="font-ui text-sm">
                      Kirim perintah di atas ke <strong>@{botUsername}</strong> di Telegram.
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3 pt-3 border-t border-ink-black">
                <p className="font-mono-label text-[10px] uppercase tracking-[0.16em]">
                  NOTIFIKASI OTOMATIS
                </p>

                <div className="space-y-2">
                  {(
                    [
                      {
                        key: "notify_reminders" as const,
                        label: "Pengingat H-3 & H-0 jatuh tempo",
                      },
                      {
                        key: "notify_weekly_digest" as const,
                        label: "Rekap mingguan (Minggu 20:00 WIB)",
                      },
                      {
                        key: "notify_monthly_digest" as const,
                        label: "Rekap bulanan & skor 50/30/20",
                      },
                    ] as const
                  ).map((pref) => (
                    <label
                      key={pref.key}
                      className="flex items-center justify-between gap-3 rounded-[25px] border border-ink-black px-3.5 py-2.5 cursor-pointer hover:bg-eclipse-green/30"
                    >
                      <span className="font-ui text-sm sm:text-base">{pref.label}</span>
                      <input
                        type="checkbox"
                        checked={telegramLink[pref.key]}
                        onChange={(e) =>
                          void updateTelegramPrefs({
                            notify_reminders: telegramLink.notify_reminders,
                            notify_weekly_digest: telegramLink.notify_weekly_digest,
                            notify_monthly_digest: telegramLink.notify_monthly_digest,
                            [pref.key]: e.target.checked,
                          })
                        }
                        className="h-4 w-4 accent-ink-black shrink-0"
                      />
                    </label>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => void unlinkTelegram()}
                  className="inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black bg-ink-black text-paper-white px-4 py-2 font-mono-label text-[11px] uppercase tracking-[0.1em] hover:bg-eclipse-green hover:text-ink-black transition-colors cursor-pointer"
                >
                  <Unplug size={13} strokeWidth={1.5} aria-hidden="true" />
                  PUTUSKAN TAUTAN
                </button>
              </div>
            )}
          </section>
      </div>
    </div>
  );
}
