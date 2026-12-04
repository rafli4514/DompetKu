"use client";

import { useMemo } from "react";
import { SignIn, SignUp } from "@clerk/nextjs";
import { getDompetkuAuthAppearance } from "@/lib/clerk-appearance";
import { useThemeScheme } from "./ThemeToggle";

export function ClerkSignInForm() {
  const { resolved } = useThemeScheme();
  const appearance = useMemo(
    () => getDompetkuAuthAppearance(resolved),
    [resolved]
  );

  return (
    <SignIn
      path="/sign-in"
      routing="path"
      signUpUrl="/sign-up"
      fallbackRedirectUrl="/dashboard"
      appearance={appearance}
    />
  );
}

export function ClerkSignUpForm() {
  const { resolved } = useThemeScheme();
  const appearance = useMemo(
    () => getDompetkuAuthAppearance(resolved),
    [resolved]
  );

  return (
    <SignUp
      path="/sign-up"
      routing="path"
      signInUrl="/sign-in"
      fallbackRedirectUrl="/dashboard"
      appearance={appearance}
    />
  );
}
