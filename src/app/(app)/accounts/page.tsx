import type { Metadata } from "next";
import { AccountsView } from "@/components/AccountsView";
import { ProtectedPage } from "@/components/ProtectedPage";

export const metadata: Metadata = {
  title: "Akun & Kartu Kredit — DompetKu",
  description: "Kelola multi-dompet, bank, banyak e-wallet, dan kartu kredit dengan drag-and-drop.",
};

export default function AccountsPage() {
  return (
    <ProtectedPage>
      <AccountsView />
    </ProtectedPage>
  );
}
