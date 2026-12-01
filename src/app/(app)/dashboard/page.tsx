import type { Metadata } from "next";
import { DashboardCanvas } from "@/components/DashboardCanvas";
import { ProtectedPage } from "@/components/ProtectedPage";

export const metadata: Metadata = {
  title: "Dashboard — DompetKu",
  description: "Pusat kendali modular drag-and-drop dan ringkasan keuangan pribadi DompetKu.",
};

export default function DashboardPage() {
  return (
    <ProtectedPage>
      <DashboardCanvas />
    </ProtectedPage>
  );
}
