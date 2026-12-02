import { Suspense } from "react";
import type { Metadata } from "next";
import { SignUp } from "@clerk/nextjs";
import { AuthPageShell, AuthSkeleton } from "@/components/AuthPageShell";
import { DOMPETKU_CLERK_APPEARANCE } from "@/lib/clerk-appearance";

export const metadata: Metadata = {
  title: "Daftar — DompetKu",
  description: "Buat akun DompetKu baru.",
};

export default function SignUpPage() {
  return (
    <AuthPageShell>
      <Suspense fallback={<AuthSkeleton />}>
        <SignUp
          path="/sign-up"
          routing="path"
          signInUrl="/sign-in"
          fallbackRedirectUrl="/dashboard"
          appearance={DOMPETKU_CLERK_APPEARANCE}
        />
      </Suspense>
    </AuthPageShell>
  );
}
