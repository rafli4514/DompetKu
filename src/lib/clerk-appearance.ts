import type { ComponentProps } from "react";
import type { ClerkProvider, SignIn } from "@clerk/nextjs";

type ClerkAppearance = NonNullable<ComponentProps<typeof SignIn>["appearance"]>;
type ClerkLocalization = NonNullable<
  ComponentProps<typeof ClerkProvider>["localization"]
>;

/**
 * Full Bahasa Indonesia localization for Clerk Core 3 auth flows.
 */
export const DOMPETKU_CLERK_LOCALIZATION: ClerkLocalization = {
  locale: "id-ID",
  socialButtonsBlockButton: "Lanjutkan dengan {{provider|titleize}}",
  socialButtonsBlockButtonManyInView: "{{provider|titleize}}",
  lastAuthenticationStrategy: "Terakhir digunakan",
  dividerText: "atau",
  formFieldLabel__emailAddress: "Alamat email",
  formFieldLabel__username: "Nama pengguna",
  formFieldLabel__emailAddress_username: "Email atau nama pengguna",
  formFieldLabel__password: "Kata sandi",
  formFieldLabel__currentPassword: "Kata sandi saat ini",
  formFieldLabel__newPassword: "Kata sandi baru",
  formFieldLabel__confirmPassword: "Konfirmasi kata sandi",
  formFieldLabel__firstName: "Nama depan",
  formFieldLabel__lastName: "Nama belakang",
  formFieldLabel__backupCode: "Kode cadangan",
  formFieldInputPlaceholder__emailAddress: "nama@email.com",
  formFieldInputPlaceholder__username: "username",
  formFieldInputPlaceholder__emailAddress_username: "nama@email.com",
  formFieldInputPlaceholder__password: "Masukkan kata sandi",
  formFieldInputPlaceholder__signUpPassword: "Minimal 8 karakter",
  formFieldInputPlaceholder__firstName: "Nama depan",
  formFieldInputPlaceholder__lastName: "Nama belakang",
  formFieldAction__forgotPassword: "Lupa kata sandi?",
  formFieldAction__showPassword: "Tampilkan kata sandi",
  formFieldAction__hidePassword: "Sembunyikan kata sandi",
  formFieldHintText__optional: "Opsional",
  formButtonPrimary: "Lanjutkan",
  formButtonPrimary__verify: "Verifikasi",
  signInEnterPasswordTitle: "Masukkan kata sandi",
  backButton: "Kembali",
  footerActionLink__useAnotherMethod: "Gunakan metode lain",
  signIn: {
    start: {
      title: "Masuk ke DompetKu",
      subtitle: "Selamat datang kembali — lanjutkan kelola arus kasmu.",
      actionText: "Belum punya akun?",
      actionLink: "Daftar gratis",
      actionLink__use_email: "Gunakan email",
      actionLink__use_username: "Gunakan nama pengguna",
      actionLink__use_email_username: "Gunakan email atau nama pengguna",
      actionLink__use_passkey: "Masuk dengan Passkey",
    },
    password: {
      title: "Masukkan kata sandi",
      subtitle: "Masukkan kata sandi untuk akunmu.",
      actionLink: "Gunakan metode lain",
    },
    forgotPassword: {
      title: "Lupa kata sandi?",
      subtitle: "Kami akan mengirim kode verifikasi ke emailmu.",
    },
    forgotPasswordAlternativeMethods: {
      title: "Lupa kata sandi?",
      label__alternativeMethods: "Atau masuk dengan cara lain",
      blockButton__resetPassword: "Atur ulang kata sandi",
    },
  },
  signUp: {
    start: {
      title: "Buat akun DompetKu",
      subtitle: "Gratis tanpa iklan — mulai rapikan keuanganmu hari ini.",
      actionText: "Sudah punya akun?",
      actionLink: "Masuk",
    },
    emailCode: {
      title: "Verifikasi emailmu",
      subtitle: "Masukkan kode verifikasi yang dikirim ke emailmu.",
      formTitle: "Kode verifikasi",
      formSubtitle: "Masukkan kode 6 digit yang kami kirim ke alamat emailmu.",
      resendButton: "Kirim ulang kode",
    },
    continue: {
      title: "Lengkapi data akun",
      subtitle: "Satu langkah lagi untuk masuk ke DompetKu.",
      actionText: "Sudah punya akun?",
      actionLink: "Masuk",
    },
  },
};

/**
 * Global Clerk appearance for <ClerkProvider> (covers UserButton, UserProfile, etc.)
 */
export const DOMPETKU_CLERK_BASE_APPEARANCE: ClerkAppearance = {
  variables: {
    colorPrimary: "#00966b",
    colorPrimaryForeground: "#ffffff",
    colorDanger: "#e06d53",
    colorRing: "rgba(0, 150, 107, 0.28)",
    colorModalBackdrop: "rgba(6, 24, 16, 0.65)",
    borderRadius: "0.875rem",
    fontFamily: "var(--font-ui)",
    fontFamilyButtons: "var(--font-ui)",
  },
  options: {
    logoPlacement: "none",
    socialButtonsPlacement: "top",
    socialButtonsVariant: "blockButton",
    showOptionalFields: false,
  },
};

/**
 * Seamless borderless Emerald appearance for /sign-in and /sign-up.
 * Reacts live to Light & Dark theme changes so the Clerk form melts directly into AuthPageShell.
 */
export function getDompetkuAuthAppearance(
  resolvedTheme: "light" | "dark"
): ClerkAppearance {
  const isDark = resolvedTheme === "dark";

  return {
    variables: {
      colorPrimary: isDark ? "#00a878" : "#00966b",
      colorPrimaryForeground: "#ffffff",
      colorBackground: isDark ? "#09110e" : "#f4f7f6",
      colorForeground: isDark ? "#f0faf6" : "#0f1f1a",
      colorMuted: isDark ? "#0f1915" : "#edf3f0",
      colorMutedForeground: isDark ? "#86a096" : "#526b62",
      colorInput: isDark ? "#0f1915" : "#ffffff",
      colorInputForeground: isDark ? "#f0faf6" : "#0f1f1a",
      colorBorder: isDark
        ? "rgba(236, 245, 242, 0.14)"
        : "rgba(15, 31, 26, 0.13)",
      colorNeutral: isDark ? "#f0faf6" : "#0f1f1a",
      colorDanger: "#e06d53",
      colorRing: isDark
        ? "rgba(0, 168, 120, 0.32)"
        : "rgba(0, 150, 107, 0.25)",
      colorModalBackdrop: "rgba(6, 24, 16, 0.68)",
      borderRadius: "0.875rem",
      fontFamily: "var(--font-ui)",
      fontFamilyButtons: "var(--font-ui)",
    },
    options: {
      logoPlacement: "none",
      socialButtonsPlacement: "top",
      socialButtonsVariant: "blockButton",
      showOptionalFields: false,
    },
    elements: {
      rootBox: "w-full max-w-[400px] mx-auto",
      cardBox: "w-full shadow-none border-0 bg-transparent",
      card: "w-full bg-transparent shadow-none border-0 p-0 gap-5",
      header: "text-left gap-1",
      headerTitle:
        "font-display text-[1.75rem] font-semibold tracking-[-0.02em] leading-tight text-[var(--lp-ink)]",
      headerSubtitle: "hidden",
      socialButtonsBlockButton:
        "h-11 rounded-full border border-[var(--lp-border-strong)] bg-[var(--lp-surface)] hover:bg-[var(--lp-surface-hover)] text-[var(--lp-ink)] font-ui text-sm font-medium shadow-none transition-colors",
      socialButtonsBlockButtonText: "font-ui text-sm font-medium",
      dividerLine: "bg-[var(--lp-border-strong)]",
      dividerText:
        "font-mono-label text-[11px] uppercase tracking-[0.14em] text-[var(--lp-muted)]",
      formFieldLabel:
        "font-ui text-xs font-medium text-[var(--lp-ink)] mb-1",
      formFieldInput:
        "h-11 rounded-2xl border border-[var(--lp-border-strong)] bg-[var(--lp-surface)] px-4 font-ui text-sm text-[var(--lp-ink)] placeholder:text-[var(--lp-muted)]/70 shadow-none transition-colors focus:border-[#00966b]",
      formFieldInputShowPasswordButton:
        "text-[var(--lp-muted)] hover:text-[var(--lp-ink)]",
      formFieldAction:
        "font-ui text-xs font-medium text-[var(--lp-accent-text)] hover:underline underline-offset-4",
      formButtonPrimary:
        "h-11 rounded-full bg-[#00966b] hover:bg-[#00855e] text-white font-ui text-sm font-semibold shadow-none transition-colors",
      formButtonReset:
        "font-ui text-xs font-medium text-[var(--lp-accent-text)] hover:underline underline-offset-4",
      identityPreview:
        "rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] px-3.5 py-2.5",
      identityPreviewText: "font-ui text-sm text-[var(--lp-ink)]",
      identityPreviewEditButton:
        "text-[var(--lp-accent-text)] hover:text-[#00855e]",
      otpCodeFieldInput:
        "rounded-xl border border-[var(--lp-border-strong)] bg-[var(--lp-surface)] text-[var(--lp-ink)] font-mono-label text-base font-semibold",
      footer:
        "bg-transparent bg-none border-0 shadow-none pt-3 [&>div:last-child]:bg-transparent",
      footerAction: "bg-transparent justify-center pt-1",
      footerActionText: "font-ui text-sm text-[var(--lp-muted)]",
      footerActionLink:
        "font-ui text-sm font-semibold text-[var(--lp-accent-text)] hover:underline underline-offset-4",
      alert:
        "rounded-2xl border border-[#e06d53]/40 bg-[#e06d53]/10 text-[var(--lp-ink)]",
      alertText: "font-ui text-xs leading-relaxed",
    },
  };
}
