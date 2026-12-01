import { Suspense, type ReactNode } from "react";
import { auth } from "@clerk/nextjs/server";

async function AuthGate({ children }: { children: ReactNode }) {
  await auth.protect();
  return <>{children}</>;
}

export function ProtectedPage({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  return (
    <Suspense fallback={fallback ?? null}>
      <AuthGate>{children}</AuthGate>
    </Suspense>
  );
}
