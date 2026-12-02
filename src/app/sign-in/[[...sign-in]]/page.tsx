import { Suspense } from "react";
import type { Metadata } from "next";
import { SignIn } from "@clerk/nextjs";
import { AuthPageShell, AuthSkeleton } from "@/components/AuthPageShell";
import { DOMPETKU_CLERK_APPEARANCE } from "@/lib/clerk-appearance";

export const metadata: Metadata = {
  title: "Masuk — DompetKu",
  description: "Masuk ke akun DompetKu kamu.",
};

export default function SignInPage() {
  return (
    <AuthPageShell>
      <Suspense fallback={<AuthSkeleton />}>
        <SignIn
          path="/sign-in"
          routing="path"
          signUpUrl="/sign-up"
          fallbackRedirectUrl="/dashboard"
          appearance={DOMPETKU_CLERK_APPEARANCE}
        />
      </Suspense>
    </AuthPageShell>
  );
}
