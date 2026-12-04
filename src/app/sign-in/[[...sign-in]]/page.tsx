import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthPageShell, AuthSkeleton } from "@/components/AuthPageShell";
import { ClerkSignInForm } from "@/components/ClerkAuthView";

export const metadata: Metadata = {
  title: "Masuk — DompetKu",
  description: "Masuk ke akun DompetKu kamu.",
};

export default function SignInPage() {
  return (
    <AuthPageShell>
      <Suspense fallback={<AuthSkeleton />}>
        <ClerkSignInForm />
      </Suspense>
    </AuthPageShell>
  );
}
