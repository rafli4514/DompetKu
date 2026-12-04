import {
  Camera,
  Check,
  PieChart,
  Repeat,
  Send,
  Split,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { ScrollReveal } from "./ScrollReveal";

const CARD_BASE =
  "group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-6 shadow-[var(--lp-shadow)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#00966b]/55";

export function LandingFeatureBento() {
  return (
    <div className="space-y-8">
      {/* Row 1: Asymmetric 6 + 3 + 3 with differential scroll-driven parallax depths */}
      <div className="lp-parallax-stage grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12">
        {/* Card 1 (Wide 6 cols): Scan Struk AI & Kamera */}
        <ScrollReveal offsetY={34} className="md:col-span-2 lg:col-span-6">
        <div
          className="lp-parallax-layer h-full"
          style={
            {
              "--lp-parallax-from": "20px",
              "--lp-parallax-to": "-10px",
            } as React.CSSProperties
          }
        >
        <article className={`${CARD_BASE} min-h-[320px]`}>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[#00966b]/12 blur-3xl transition-opacity duration-300 group-hover:opacity-100 opacity-55"
          />

          <div className="relative z-10 grid h-full grid-cols-1 gap-6 sm:grid-cols-12">
            <div className="sm:col-span-6 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="flex items-center gap-2.5 text-[var(--lp-ink)]">
                  <Camera
                    size={17}
                    strokeWidth={1.65}
                    className="text-[var(--lp-accent-text)] shrink-0"
                    aria-hidden="true"
                  />
                  <h3 className="font-display text-base font-semibold tracking-tight">
                    Scan Struk &amp; AI Quick-Add
                  </h3>
                </div>

                <p className="font-ui text-sm leading-relaxed text-[var(--lp-muted)]">
                  Jepret struk langsung dari kamera atau ketik bebas —{" "}
                  <span className="font-semibold text-[var(--lp-ink)]">
                    ekstrak nominal, merchant, dan rincian item
                  </span>{" "}
                  otomatis dengan Gemini AI.
                </p>
              </div>

              <ul className="space-y-1.5 font-ui text-xs text-[var(--lp-muted)]">
                {[
                  "Mode kamera langsung & unggah galeri",
                  "Paham bahasa santai Indonesia",
                  "Arsip foto struk tersimpan privat",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <Check
                      size={13}
                      className="text-[var(--lp-accent-text)] shrink-0"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Subtle Wireframe Receipt Scanner Art */}
            <div
              aria-hidden="true"
              className="sm:col-span-6 relative flex items-center justify-center rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface-sub)] p-4 overflow-hidden"
            >
              <div
                className="pointer-events-none absolute inset-0 opacity-60"
                style={{
                  backgroundImage:
                    "radial-gradient(var(--lp-dot) 1px, transparent 1px)",
                  backgroundSize: "16px 16px",
                }}
              />
              <div className="relative w-full max-w-[205px] rounded-xl border border-[var(--lp-border-strong)] bg-[var(--lp-surface)] p-3.5 shadow-lg space-y-2.5">
                <span className="absolute -left-1.5 -top-1.5 h-3.5 w-3.5 border-l-2 border-t-2 border-[var(--lp-accent)] rounded-tl-md" />
                <span className="absolute -right-1.5 -top-1.5 h-3.5 w-3.5 border-r-2 border-t-2 border-[var(--lp-accent)] rounded-tr-md" />
                <span className="absolute -bottom-1.5 -left-1.5 h-3.5 w-3.5 border-b-2 border-l-2 border-[var(--lp-accent)] rounded-bl-md" />
                <span className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 border-b-2 border-r-2 border-[var(--lp-accent)] rounded-br-md" />

                <div className="flex items-center justify-between text-[10px] font-mono-label text-[var(--lp-muted)]">
                  <span>GEMINI OCR</span>
                  <span className="font-semibold text-[var(--lp-accent-text)]">98%</span>
                </div>
                <div className="space-y-1.5 border-y border-dashed border-[var(--lp-border-strong)] py-2 font-mono-label text-[10px] text-[var(--lp-muted)]">
                  <div className="flex justify-between">
                    <span>Jus Apel</span>
                    <span>8.000</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Jus Mangga</span>
                    <span>14.000</span>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-0.5">
                  <span className="font-mono-label text-[10px] text-[var(--lp-muted)]">
                    TOTAL
                  </span>
                  <span className="font-ui text-xs font-bold text-[var(--lp-ink)]">
                    Rp 26.620
                  </span>
                </div>
              </div>
            </div>
          </div>
        </article>
        </div>
        </ScrollReveal>

        {/* Card 2 (3 cols): Telegram Realtime */}
        <ScrollReveal delay={90} offsetY={56} className="lg:col-span-3">
        <div
          className="lp-parallax-layer h-full"
          style={
            {
              "--lp-parallax-from": "46px",
              "--lp-parallax-to": "-24px",
            } as React.CSSProperties
          }
        >
        <article className={`${CARD_BASE} min-h-[320px]`}>
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 text-[var(--lp-ink)]">
              <Send
                size={16}
                strokeWidth={1.65}
                className="text-[var(--lp-accent-text)] shrink-0"
                aria-hidden="true"
              />
              <h3 className="font-display text-base font-semibold tracking-tight">
                Telegram Realtime
              </h3>
            </div>
            <p className="font-ui text-sm leading-relaxed text-[var(--lp-muted)]">
              Catat transaksi lewat{" "}
              <span className="font-semibold text-[var(--lp-ink)]">@DompetKyuBot</span>{" "}
              kapan saja dengan{" "}
              <span className="font-semibold text-[var(--lp-ink)]">
                sinkronisasi langsung
              </span>{" "}
              ke web.
            </p>
          </div>

          <div
            aria-hidden="true"
            className="relative mt-6 flex-1 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface-sub)] p-3.5 flex flex-col justify-between overflow-hidden"
          >
            <div className="relative space-y-2">
              <div className="ml-auto w-fit rounded-xl rounded-br-sm border border-[#00966b]/35 bg-[#00966b]/15 px-2.5 py-1.5 font-mono-label text-[10px] font-medium text-[var(--lp-ink)]">
                kopi 28rb gopay
              </div>
              <div className="w-fit rounded-xl rounded-bl-sm border border-[var(--lp-border-strong)] bg-[var(--lp-surface)] px-2.5 py-1.5 font-ui text-[10px] text-[var(--lp-muted)]">
                <span className="text-[var(--lp-accent-text)] font-semibold">
                  ✓ Tercatat
                </span>{" "}
                · Rp 28.000
              </div>
            </div>
            <div className="relative mt-3 flex items-center justify-between border-t border-[var(--lp-border)] pt-2.5 font-mono-label text-[9px] text-[var(--lp-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--lp-accent)]" />
                LIVE SYNC
              </span>
              <span>WEB ↔ BOT</span>
            </div>
          </div>
        </article>
        </div>
        </ScrollReveal>

        {/* Card 3 (3 cols): Multi-Dompet & CC */}
        <ScrollReveal delay={180} offsetY={76} className="lg:col-span-3">
        <div
          className="lp-parallax-layer h-full"
          style={
            {
              "--lp-parallax-from": "68px",
              "--lp-parallax-to": "-36px",
            } as React.CSSProperties
          }
        >
        <article className={`${CARD_BASE} min-h-[320px]`}>
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 text-[var(--lp-ink)]">
              <Wallet
                size={16}
                strokeWidth={1.65}
                className="text-[var(--lp-accent-text)] shrink-0"
                aria-hidden="true"
              />
              <h3 className="font-display text-base font-semibold tracking-tight">
                Multi-Dompet &amp; CC
              </h3>
            </div>
            <p className="font-ui text-sm leading-relaxed text-[var(--lp-muted)]">
              Kelola{" "}
              <span className="font-semibold text-[var(--lp-ink)]">
                Bank, E-Wallet, Tunai, dan Kartu Kredit
              </span>{" "}
              dengan saldo yang terjaga ketat oleh RPC database.
            </p>
          </div>

          <div
            aria-hidden="true"
            className="relative mt-6 space-y-2 font-mono-label text-[10px]"
          >
            {[
              { name: "BCA Utama", meta: "bank", active: true },
              { name: "Dana Darurat", meta: "darurat", active: true },
              { name: "GoPay", meta: "ewallet", active: false },
              { name: "CC Mandiri", meta: "limit", active: false },
            ].map((row) => (
              <div
                key={row.name}
                className="flex items-center justify-between gap-2 border-b border-dashed border-[var(--lp-border-strong)] pb-2 last:border-b-0 last:pb-0"
              >
                <span className="rounded-md border border-[var(--lp-border)] bg-[var(--lp-surface-sub)] px-2 py-1 text-[var(--lp-ink)]">
                  {row.name}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[9px] font-medium ${
                    row.active
                      ? "border-[#00966b]/35 bg-[var(--lp-accent-soft)] text-[var(--lp-accent-text)]"
                      : "border-[var(--lp-border)] bg-[var(--lp-surface-sub)] text-[var(--lp-muted)]"
                  }`}
                >
                  {row.meta}
                </span>
              </div>
            ))}
          </div>
        </article>
        </div>
        </ScrollReveal>
      </div>

      {/* Row 2: 4 Equal Minimal Cards with staggered scroll-driven travel offsets */}
      <div className="lp-parallax-stage grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ScrollReveal delay={0} offsetY={30}>
        <div
          className="lp-parallax-layer h-full"
          style={
            {
              "--lp-parallax-from": "16px",
              "--lp-parallax-to": "-8px",
            } as React.CSSProperties
          }
        >
        <article className={`${CARD_BASE} min-h-[245px]`}>
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5 text-[var(--lp-ink)]">
              <PieChart
                size={16}
                strokeWidth={1.65}
                className="text-[var(--lp-accent-text)] shrink-0"
                aria-hidden="true"
              />
              <h3 className="font-display text-base font-semibold tracking-tight">
                Budget 50/30/20
              </h3>
            </div>
            <p className="font-ui text-sm leading-relaxed text-[var(--lp-muted)]">
              Atur batas bulanan dan pantau{" "}
              <span className="font-semibold text-[var(--lp-ink)]">
                realisasi vs budget
              </span>{" "}
              per kategori.
            </p>
          </div>

          <div aria-hidden="true" className="mt-6 space-y-2.5">
            {[
              { label: "Kebutuhan", pct: "54%", w: "54%" },
              { label: "Keinginan", pct: "26%", w: "26%" },
              { label: "Tabungan", pct: "20%", w: "20%" },
            ].map((b) => (
              <div key={b.label} className="space-y-1">
                <div className="flex justify-between font-mono-label text-[10px] text-[var(--lp-muted)]">
                  <span>{b.label}</span>
                  <span className="font-medium text-[var(--lp-ink)]">{b.pct}</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--lp-surface-sub)]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#00855e] to-[#34d399]"
                    style={{ width: b.w }}
                  />
                </div>
              </div>
            ))}
          </div>
        </article>
        </div>
        </ScrollReveal>

        <ScrollReveal delay={75} offsetY={46}>
        <div
          className="lp-parallax-layer h-full"
          style={
            {
              "--lp-parallax-from": "34px",
              "--lp-parallax-to": "-18px",
            } as React.CSSProperties
          }
        >
        <article className={`${CARD_BASE} min-h-[245px]`}>
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5 text-[var(--lp-ink)]">
              <Split
                size={16}
                strokeWidth={1.65}
                className="text-[var(--lp-accent-text)] shrink-0"
                aria-hidden="true"
              />
              <h3 className="font-display text-base font-semibold tracking-tight">
                Split Bill &amp; Utang
              </h3>
            </div>
            <p className="font-ui text-sm leading-relaxed text-[var(--lp-muted)]">
              Catat talangan teman otomatis jadi{" "}
              <span className="font-semibold text-[var(--lp-ink)]">
                piutang terpisah
              </span>{" "}
              tanpa mendistorsi grafik belanjamu.
            </p>
          </div>

          <div
            aria-hidden="true"
            className="mt-6 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface-sub)] p-3 space-y-2 font-mono-label text-[10px]"
          >
            <div className="flex justify-between text-[var(--lp-muted)]">
              <span>Total Makan</span>
              <span className="font-semibold text-[var(--lp-ink)]">Rp 300.000</span>
            </div>
            <div className="h-px bg-[var(--lp-border)]" />
            <div className="flex justify-between text-[var(--lp-muted)]">
              <span>Porsi Pribadi</span>
              <span className="font-semibold text-[var(--lp-accent-text)]">Rp 100.000</span>
            </div>
            <div className="flex justify-between text-[var(--lp-muted)]">
              <span>Piutang 2 Teman</span>
              <span className="text-[var(--lp-ink)]">Rp 200.000</span>
            </div>
          </div>
        </article>
        </div>
        </ScrollReveal>

        <ScrollReveal delay={150} offsetY={62}>
        <div
          className="lp-parallax-layer h-full"
          style={
            {
              "--lp-parallax-from": "52px",
              "--lp-parallax-to": "-28px",
            } as React.CSSProperties
          }
        >
        <article className={`${CARD_BASE} min-h-[245px]`}>
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5 text-[var(--lp-ink)]">
              <Repeat
                size={16}
                strokeWidth={1.65}
                className="text-[var(--lp-accent-text)] shrink-0"
                aria-hidden="true"
              />
              <h3 className="font-display text-base font-semibold tracking-tight">
                Jadwal &amp; Pengingat
              </h3>
            </div>
            <p className="font-ui text-sm leading-relaxed text-[var(--lp-muted)]">
              Kos, langganan, dan gaji berjalan lewat{" "}
              <span className="font-semibold text-[var(--lp-ink)]">
                cron otomatis &amp; notifikasi Telegram
              </span>
              .
            </p>
          </div>

          <div
            aria-hidden="true"
            className="mt-6 space-y-2 font-mono-label text-[10px]"
          >
            {[
              { label: "Gaji Bulanan", tag: "Tgl 01", ok: true },
              { label: "Kost & Listrik", tag: "Tgl 03", ok: true },
              { label: "Netflix & Cloud", tag: "Tgl 15", ok: false },
            ].map((r) => (
              <div
                key={r.label}
                className="flex items-center justify-between rounded-lg border border-[var(--lp-border)] bg-[var(--lp-surface-sub)] px-2.5 py-1.5"
              >
                <span className="text-[var(--lp-ink)] truncate">{r.label}</span>
                <span
                  className={
                    r.ok
                      ? "font-semibold text-[var(--lp-accent-text)] shrink-0"
                      : "text-[var(--lp-muted)] shrink-0"
                  }
                >
                  {r.tag}
                </span>
              </div>
            ))}
          </div>
        </article>
        </div>
        </ScrollReveal>

        <ScrollReveal delay={225} offsetY={78}>
        <div
          className="lp-parallax-layer h-full"
          style={
            {
              "--lp-parallax-from": "70px",
              "--lp-parallax-to": "-38px",
            } as React.CSSProperties
          }
        >
        <article className={`${CARD_BASE} min-h-[245px]`}>
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5 text-[var(--lp-ink)]">
              <TrendingUp
                size={16}
                strokeWidth={1.65}
                className="text-[var(--lp-accent-text)] shrink-0"
                aria-hidden="true"
              />
              <h3 className="font-display text-base font-semibold tracking-tight">
                Investasi &amp; Target
              </h3>
            </div>
            <p className="font-ui text-sm leading-relaxed text-[var(--lp-muted)]">
              Pantau{" "}
              <span className="font-semibold text-[var(--lp-ink)]">
                harga pasar live
              </span>{" "}
              saham, emas, kripto serta progres dana darurat &amp; wishlist.
            </p>
          </div>

          <div
            aria-hidden="true"
            className="mt-6 rounded-xl border border-[var(--lp-border)] bg-[var(--lp-surface-sub)] p-3"
          >
            <div className="flex items-center justify-between font-mono-label text-[10px] mb-2">
              <span className="text-[var(--lp-muted)]">BBCA · XAU · BTC</span>
              <span className="font-semibold text-[var(--lp-accent-text)]">+8.4%</span>
            </div>
            <svg viewBox="0 0 180 44" className="h-10 w-full">
              <defs>
                <linearGradient id="bentoSparkGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00966b" stopOpacity="0.38" />
                  <stop offset="100%" stopColor="#00966b" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M 2 34 L 30 29 L 58 32 L 88 20 L 118 23 L 148 11 L 176 6 L 176 42 L 2 42 Z"
                fill="url(#bentoSparkGrad)"
              />
              <path
                d="M 2 34 L 30 29 L 58 32 L 88 20 L 118 23 L 148 11 L 176 6"
                fill="none"
                stroke="#00966b"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="176" cy="6" r="3" fill="#00966b" />
            </svg>
          </div>
        </article>
        </div>
        </ScrollReveal>
      </div>

      {/* Supabase-style Quiet Platform Tagline */}
      <ScrollReveal delay={80}>
        <p className="pt-1 font-display text-base sm:text-lg font-medium tracking-tight text-[var(--lp-muted)]">
          <span className="text-[var(--lp-ink)] font-semibold">
            Gunakan satu atau semuanya.
          </span>{" "}
          Seluruh fitur keuangan pribadi terintegrasi rapi dalam satu workspace.
        </p>
      </ScrollReveal>
    </div>
  );
}
