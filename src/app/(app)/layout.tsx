import { Suspense, type ReactNode } from "react";
import { loadWorkspaceSnapshot } from "@/lib/workspace-server";
import { WorkspaceProvider } from "@/components/WorkspaceProvider";
import { AppShell } from "@/components/AppShell";
import { AppLoadingScreen } from "@/components/AppLoadingScreen";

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
    <Suspense fallback={<AppLoadingScreen />}>
      <AuthenticatedWorkspace>{children}</AuthenticatedWorkspace>
    </Suspense>
  );
}
