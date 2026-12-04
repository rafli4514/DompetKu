import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthPageShell, AuthSkeleton } from "@/components/AuthPageShell";
import { ClerkSignUpForm } from "@/components/ClerkAuthView";

export const metadata: Metadata = {
  title: "Daftar — DompetKu",
  description: "Buat akun DompetKu baru.",
};

export default function SignUpPage() {
  return (
    <AuthPageShell>
      <Suspense fallback={<AuthSkeleton />}>
        <ClerkSignUpForm />
      </Suspense>
    </AuthPageShell>
  );
}
