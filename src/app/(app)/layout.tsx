import { Suspense, type ReactNode } from "react";
import { loadWorkspaceSnapshot } from "@/lib/workspace-server";
import { WorkspaceProvider } from "@/components/WorkspaceProvider";
import { AppShell } from "@/components/AppShell";

async function AuthenticatedWorkspace({ children }: { children: ReactNode }) {
  const snapshot = await loadWorkspaceSnapshot();
  return (
    <WorkspaceProvider initial={snapshot}>
      <AppShell>{children}</AppShell>
    </WorkspaceProvider>
  );
}

export default function AppGroupLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-paper-white flex items-center justify-center px-6">
          <div className="rounded-[25px] border border-ink-black bg-paper-white px-8 py-6 text-center">
            <p className="font-mono-label text-xs uppercase tracking-[0.2em] text-ink-black">
              DOMPETKU // MEMUAT TERMINAL KEUANGAN...
            </p>
          </div>
        </div>
      }
    >
      <AuthenticatedWorkspace>{children}</AuthenticatedWorkspace>
    </Suspense>
  );
}
