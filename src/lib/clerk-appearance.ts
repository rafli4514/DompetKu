import type { ComponentProps } from "react";
import type { SignIn } from "@clerk/nextjs";

type ClerkAppearance = NonNullable<ComponentProps<typeof SignIn>["appearance"]>;

/**
 * Minimalist DompetKu Emerald (#00966B) appearance for Clerk Core 3 (<SignIn /> & <SignUp />).
 * Preserves Clerk's native CSS `color-scheme` support so Light and Dark Mode adapt cleanly.
 */
export const DOMPETKU_CLERK_APPEARANCE: ClerkAppearance = {
  variables: {
    colorPrimary: "#00966B",
    colorPrimaryForeground: "#ffffff",
    colorRing: "rgba(0, 150, 107, 0.25)",
    borderRadius: "0.75rem",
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
    cardBox:
      "w-full rounded-[20px] shadow-[0_4px_24px_rgba(15,31,26,0.06)] border border-ink-black/10",
    card: "rounded-[20px] px-6 py-7 sm:px-7 sm:py-8",
    headerTitle: "font-display text-lg font-semibold tracking-tight",
    headerSubtitle: "hidden",
    formButtonPrimary:
      "rounded-[12px] bg-[#00966B] hover:bg-[#007D59] text-white font-ui font-medium shadow-none transition-colors",
    socialButtonsBlockButton:
      "rounded-[12px] font-ui font-medium shadow-none transition-colors",
    formFieldInput: "rounded-[12px] font-ui shadow-none",
    footerActionLink: "text-[#00966B] hover:text-[#007D59] font-medium",
  },
};
