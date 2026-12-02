"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useClerk, SignOutButton, Show } from "@clerk/nextjs";
import {
  AlertTriangle,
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
  Trash2,
  Unplug,
  UserCog,
  X,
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
  const router = useRouter();
  const { openUserProfile, signOut } = useClerk();
  const {
    mode,
    profile,
    telegramLink,
    privacyMode,
    togglePrivacyMode,
    saveProfile,
    deleteUserAccount,
    generateTelegramCode,
    updateTelegramPrefs,
    unlinkTelegram,
    simulatePreviewTelegramLink,
    notify,
  } = useWorkspace();

  const [username, setUsername] = useState(profile.username ?? "");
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

  // Permanent account deletion state
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState("");
  const [deletingUserAccount, setDeletingUserAccount] = useState(false);
  const [deleteAccountError, setDeleteAccountError] = useState<string | null>(null);

  const expectedDeleteKeyword = (profile.username ?? "").trim().toLowerCase() || "hapus";
  const canConfirmUserDelete =
    deleteConfirmInput.trim().toLowerCase() === expectedDeleteKeyword;

  const handleDeleteUserAccount = async () => {
    if (!canConfirmUserDelete || deletingUserAccount) return;
    setDeletingUserAccount(true);
    setDeleteAccountError(null);

    const res = await deleteUserAccount(deleteConfirmInput);
    if (!res.ok) {
      setDeletingUserAccount(false);
      setDeleteAccountError(res.error ?? "Gagal menghapus akun.");
      return;
    }

    notify("Akun berhasil dihapus permanen.");
    if (mode === "supabase") {
      try {
        await signOut({ redirectUrl: "/" });
      } catch {
        // Fallback client navigation below
      }
    }
    router.replace("/");
    router.refresh();
  };

  const botUsername =
    process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || "DompetKuBot";

  const nNeeds = Math.max(0, Math.min(100, Number(needsPct) || 0));
  const nWants = Math.max(0, Math.min(100, Number(wantsPct) || 0));
  const nSavings = Math.max(0, Math.min(100, Number(savingsPct) || 0));
  const ratioSum = nNeeds + nWants + nSavings;
  const normalizedUsername = username.trim().toLowerCase();

  const isDirty =
    normalizedUsername !== profile.username ||
    fullName.trim() !== profile.full_name ||
    timezone !== profile.timezone ||
    (Number(payday) || 1) !== profile.payday ||
    (Number(efMonths) || 6) !== profile.emergency_fund_months ||
    nNeeds !== profile.target_needs_pct ||
    nWants !== profile.target_wants_pct ||
    nSavings !== profile.target_savings_pct;

  const handleReset = () => {
    setUsername(profile.username);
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
    if (!/^[a-z0-9_]{3,20}$/.test(normalizedUsername)) {
      setError("Username harus 3–20 karakter (huruf kecil, angka, atau underscore _).");
      return;
    }
    if (ratioSum !== 100) {
      setError(`Total rasio saat ini ${ratioSum}%. Harus tepat 100%.`);
      return;
    }

    setSaving(true);
    const res = await saveProfile({
      username: normalizedUsername,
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
          <p className="font-ui text-xs font-medium opacity-65">
            Akun, preferensi &amp; target keuangan
          </p>
          <h1 className="mt-1 font-display eclipse-page-title font-light">
            Pengaturan
          </h1>
        </div>

        <span className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-1.5 font-ui text-xs font-medium">
          <Cloud size={12} strokeWidth={1.5} aria-hidden="true" />
          {mode === "supabase" ? "Cloud Sync Aktif" : "Mode Preview Lokal"}
        </span>
      </div>

      {/* Account Summary Banner */}
      <section className="rounded-[25px] border border-ink-black bg-paper-white p-5 sm:p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5 min-w-0">
          <ClerkUserAvatar />
          <div className="min-w-0">
            <p className="font-ui text-xs font-medium opacity-70 flex items-center gap-1.5">
              <ShieldCheck size={12} strokeWidth={1.5} aria-hidden="true" />
              Akun terverifikasi
            </p>
            <p className="mt-0.5 font-ui text-xl font-bold truncate">
              {profile.full_name || "Pengguna DompetKu"}
            </p>
            <p className="font-mono-label text-[11px] truncate opacity-80">
              @{profile.username}
              {profile.email ? ` · ${profile.email}` : ""}
            </p>
          </div>
        </div>

        <Show when="signed-in">
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => openUserProfile()}
              className="inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black bg-paper-white px-4 py-2 font-ui text-xs font-medium text-ink-black hover:bg-eclipse-green transition-colors cursor-pointer"
            >
              <UserCog size={14} strokeWidth={1.5} aria-hidden="true" />
              Kelola Akun
            </button>
            <SignOutButton redirectUrl="/">
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-[100px] border border-ink-black bg-ink-black px-4 py-2 font-ui text-xs font-medium text-paper-white hover:bg-eclipse-green hover:text-ink-black transition-colors cursor-pointer"
              >
                <LogOut size={13} strokeWidth={1.5} aria-hidden="true" />
                Keluar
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
              <p className="font-ui text-xs font-medium opacity-65 flex items-center gap-1.5">
                <SlidersHorizontal size={12} strokeWidth={1.5} aria-hidden="true" />
                Profil &amp; siklus keuangan
              </p>
              <h2 className="mt-0.5 font-display text-2xl font-bold tracking-tight">
                Preferensi Profil
              </h2>
            </div>

            {isDirty && (
              <span className="rounded-[25px] border border-ink-black bg-eclipse-green px-3 py-1 font-ui text-xs font-medium text-ink-black">
                Belum disimpan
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
                htmlFor="set-username"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Username (3–20 karakter)
              </label>
              <div className="relative mt-1.5 flex items-center">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 font-mono-label text-sm opacity-70"
                >
                  @
                </span>
                <input
                  id="set-username"
                  type="text"
                  required
                  minLength={3}
                  maxLength={20}
                  pattern="[a-z0-9_]{3,20}"
                  value={username}
                  onChange={(e) =>
                    setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))
                  }
                  placeholder="username_kamu"
                  className="w-full rounded-[25px] border border-ink-black bg-paper-white pl-9 pr-4 py-2.5 font-mono-label text-sm focus:outline-none focus:ring-2 focus:ring-ink-black"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="set-name"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Nama Tampilan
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
                className="block font-ui text-xs font-medium opacity-75"
              >
                Zona Waktu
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
                className="block font-ui text-xs font-medium opacity-75"
              >
                Tanggal Gajian (1–28)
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
                className="block font-ui text-xs font-medium opacity-75"
              >
                Target Dana Darurat (Bulan)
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
                <p className="font-ui text-xs opacity-65">
                  Alokasi pengeluaran ideal
                </p>
                <h3 className="mt-0.5 font-display text-lg font-bold tracking-tight">
                  Target Rasio 50 / 30 / 20
                </h3>
              </div>
              <span
                className={`rounded-[25px] border border-ink-black px-3 py-1 font-ui text-xs font-bold ${
                  ratioSum === 100
                    ? "bg-eclipse-green text-ink-black"
                    : "bg-ink-black text-paper-white"
                }`}
              >
                Total {ratioSum}%
              </span>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-ui text-xs opacity-70">
                Preset:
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
                    className={`compact-chip-btn rounded-[25px] border border-ink-black px-3 py-1 font-ui text-xs font-medium transition-colors cursor-pointer ${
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
                  className="flex items-center gap-1.5 font-ui text-xs font-medium opacity-75"
                >
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-ink-black border border-ink-black" />
                  Kebutuhan (%)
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
                  className="flex items-center gap-1.5 font-ui text-xs font-medium opacity-75"
                >
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-paper-white border border-ink-black" />
                  Keinginan (%)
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
                  className="flex items-center gap-1.5 font-ui text-xs font-medium opacity-75"
                >
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-eclipse-green border border-ink-black" />
                  Tabungan (%)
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
                className="inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-xs font-medium text-ink-black hover:bg-eclipse-green/40 transition-colors cursor-pointer"
              >
                <RotateCcw size={13} strokeWidth={1.5} aria-hidden="true" />
                Batalkan
              </button>
            )}
            <button
              type="submit"
              disabled={saving || !isDirty || ratioSum !== 100}
              className="inline-flex items-center gap-2 rounded-[25px] border border-ink-black bg-eclipse-green px-6 py-2.5 font-ui text-sm font-semibold text-ink-black cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Check size={16} strokeWidth={1.75} aria-hidden="true" />
              {saving ? "Menyimpan..." : "Simpan Pengaturan"}
            </button>
          </div>
        </form>

        {/* Appearance & Privacy Card */}
        <section className="w-full rounded-[25px] border border-ink-black bg-paper-white p-5 sm:p-6 space-y-5">
            <div>
              <p className="font-ui text-xs font-medium opacity-65">
                Tampilan &amp; privasi
              </p>
              <h2 className="mt-0.5 font-display text-2xl font-bold tracking-tight">
                Tema &amp; Mode Warna
              </h2>
            </div>

            <div className="space-y-2.5">
              <p className="font-ui text-xs font-medium opacity-75">
                Pilih tema tampilan
              </p>
              <ThemePaletteControl />
            </div>

            <div className="space-y-2.5 pt-4 border-t border-ink-black">
              <p className="font-ui text-xs font-medium opacity-75">
                Mode terang / gelap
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
                    <span className="block font-ui text-base font-bold leading-tight">
                      Mode Privasi
                    </span>
                    <span className="block font-ui text-xs opacity-75">
                      Sensor semua angka saldo (Rp ••••••)
                    </span>
                  </span>
                </span>
                <span className="shrink-0 rounded-[25px] border border-current px-2.5 py-0.5 font-ui text-xs font-medium">
                  {privacyMode ? "Aktif" : "Mati"}
                </span>
              </button>
            </div>
          </section>

        {/* Telegram Bot Card */}
        <section className="w-full rounded-[25px] border border-ink-black bg-paper-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-ui text-xs font-medium opacity-65 flex items-center gap-1.5">
                  <Bot size={12} strokeWidth={1.5} aria-hidden="true" />
                  Opsional · Otomasi chat
                </p>
                <h2 className="mt-0.5 font-display text-2xl font-bold tracking-tight">
                  Bot Telegram
                </h2>
              </div>
              <span
                className={`rounded-[25px] border border-ink-black px-3 py-1 font-ui text-xs font-medium ${
                  telegramLink
                    ? "bg-eclipse-green text-ink-black"
                    : "bg-paper-white text-ink-black"
                }`}
              >
                {telegramLink ? `@${telegramLink.telegram_username || "tertaut"}` : "Belum tertaut"}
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
                    className="inline-flex items-center gap-2 rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-2.5 font-ui text-sm font-semibold text-ink-black cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000] disabled:opacity-60"
                  >
                    <KeyRound size={15} strokeWidth={1.5} aria-hidden="true" />
                    {generatingCode ? "Membuat kode..." : "Buat Kode Tautan"}
                  </button>

                  {mode === "preview" && (
                    <button
                      type="button"
                      onClick={() => simulatePreviewTelegramLink("teman_dompetku")}
                      className="rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-xs font-medium hover:bg-eclipse-green/40 cursor-pointer"
                    >
                      Simulasi Tertaut
                    </button>
                  )}
                </div>

                {activeCode && (
                  <div className="rounded-[25px] border-2 border-ink-black bg-paper-white p-4 space-y-2.5">
                    <p className="font-ui text-xs font-medium opacity-75">
                      Kode sekali pakai (berlaku 10 menit)
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-[25px] border border-ink-black bg-eclipse-green px-4 py-2.5">
                      <code className="font-mono-label text-lg font-bold tracking-[0.16em]">
                        /link {activeCode.code}
                      </code>
                      <button
                        type="button"
                        onClick={() => void copyCommand(`/link ${activeCode.code}`)}
                        className="inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black bg-paper-white px-3 py-1 font-ui text-xs font-medium cursor-pointer"
                      >
                        <Copy size={12} strokeWidth={1.5} aria-hidden="true" /> Salin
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
                <p className="font-ui text-xs font-semibold opacity-75">
                  Notifikasi otomatis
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
                  className="inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black bg-ink-black text-paper-white px-4 py-2 font-ui text-xs font-medium hover:bg-eclipse-green hover:text-ink-black transition-colors cursor-pointer"
                >
                  <Unplug size={13} strokeWidth={1.5} aria-hidden="true" />
                  Putuskan Tautan
                </button>
              </div>
            )}
          </section>

          {/* Danger Zone: Permanent User Account Deletion */}
          <section className="rounded-[25px] border border-dashed border-ink-black bg-paper-white p-5 sm:p-7 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-ui text-xs font-medium opacity-65">
                  Zona bahaya
                </p>
                <h2 className="mt-1 font-display text-3xl font-light">
                  Hapus Akun Permanen
                </h2>
              </div>
              <AlertTriangle
                size={22}
                strokeWidth={1.5}
                className="shrink-0 mt-1"
                aria-hidden="true"
              />
            </div>

            <p className="font-ui text-sm sm:text-base leading-relaxed opacity-85">
              {mode === "supabase"
                ? "Menghapus akun akan menghapus permanen profil, seluruh dompet & transaksi, anggaran, target tabungan, investasi, utang/piutang, tautan Telegram, foto struk, serta akun login Clerk kamu. Aksi ini tidak bisa dibatalkan."
                : "Di mode preview lokal, aksi ini akan menghapus seluruh data simulasi yang tersimpan di browser dan mengembalikan kamu ke halaman awal."}
            </p>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  setDeleteConfirmInput("");
                  setDeleteAccountError(null);
                  setShowDeleteAccountModal(true);
                }}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-[25px] border border-ink-black bg-ink-black px-5 py-2.5 font-ui text-xs font-semibold text-paper-white hover:bg-eclipse-green hover:text-ink-black transition-colors cursor-pointer"
              >
                <Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />
                Hapus Akun Saya
              </button>
            </div>
          </section>
      </div>

      {/* Permanent Delete User Account Confirmation Modal */}
      {showDeleteAccountModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-black/60 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-user-account-title"
          onClick={() => {
            if (!deletingUserAccount) setShowDeleteAccountModal(false);
          }}
        >
          <div
            className="w-full sm:max-w-md max-h-[88dvh] overflow-y-auto rounded-t-[25px] sm:rounded-[25px] border-t-2 sm:border border-ink-black bg-paper-white p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] sm:pb-6 text-ink-black space-y-4 sm:space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-ink-black bg-ink-black text-paper-white">
                  <AlertTriangle size={16} strokeWidth={1.5} aria-hidden="true" />
                </span>
                <div>
                  <p className="font-ui text-xs font-medium opacity-65">
                    Konfirmasi permanen
                  </p>
                  <h2
                    id="delete-user-account-title"
                    className="font-display text-2xl font-light leading-tight"
                  >
                    Hapus Akun DompetKu?
                  </h2>
                </div>
              </div>
              <button
                type="button"
                disabled={deletingUserAccount}
                onClick={() => setShowDeleteAccountModal(false)}
                aria-label="Tutup dialog hapus akun"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[25px] border border-ink-black hover:bg-ink-black hover:text-paper-white cursor-pointer"
              >
                <X size={15} strokeWidth={1.5} />
              </button>
            </div>

            <div className="rounded-[20px] border border-ink-black bg-eclipse-green/30 p-4 space-y-1.5">
              <p className="font-ui text-sm font-bold">
                Semua data kamu akan dihapus permanen dan tidak bisa dipulihkan:
              </p>
              <p className="font-ui text-xs leading-relaxed opacity-90">
                Profil (@{profile.username}), seluruh dompet/rekening, riwayat transaksi,
                anggaran, target, wishlist, portofolio investasi, utang/piutang, aturan
                rutin, foto struk, dan tautan bot Telegram.
              </p>
            </div>

            <div>
              <label
                htmlFor="confirm-delete-user-input"
                className="font-ui text-xs font-medium"
              >
                Ketik{" "}
                <span className="rounded bg-ink-black px-1.5 py-0.5 font-mono-label text-paper-white">
                  {expectedDeleteKeyword}
                </span>{" "}
                untuk konfirmasi
              </label>
              <input
                id="confirm-delete-user-input"
                type="text"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={deleteConfirmInput}
                onChange={(e) => setDeleteConfirmInput(e.target.value)}
                placeholder={expectedDeleteKeyword}
                className="mt-2 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-mono-label text-sm"
              />
            </div>

            {deleteAccountError && (
              <p className="rounded-[18px] border border-ink-black bg-ink-black px-3.5 py-2 font-ui text-xs text-paper-white">
                {deleteAccountError}
              </p>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deletingUserAccount}
                onClick={() => setShowDeleteAccountModal(false)}
                className="rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 sm:py-2 font-ui text-xs font-medium cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={!canConfirmUserDelete || deletingUserAccount}
                onClick={() => void handleDeleteUserAccount()}
                className="inline-flex items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-ink-black px-5 py-2.5 sm:py-2 font-ui text-xs font-semibold text-paper-white hover:bg-eclipse-green hover:text-ink-black disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Trash2 size={13} strokeWidth={1.5} aria-hidden="true" />
                {deletingUserAccount ? "Menghapus akun..." : "Ya, Hapus Permanen"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
