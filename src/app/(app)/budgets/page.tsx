import type { Metadata } from "next";
import { BudgetsView } from "@/components/BudgetsView";
import { ProtectedPage } from "@/components/ProtectedPage";

export const metadata: Metadata = {
  title: "Budget & Kategori — DompetKu",
  description: "Atur batas anggaran bulanan per kategori dan kelola kategori kustom 50/30/20.",
};

export default function BudgetsPage() {
  return (
    <ProtectedPage>
      <BudgetsView />
    </ProtectedPage>
  );
}
