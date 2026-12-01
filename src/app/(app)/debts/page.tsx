import type { Metadata } from "next";
import { DebtsView } from "@/components/DebtsView";
import { ProtectedPage } from "@/components/ProtectedPage";

export const metadata: Metadata = {
  title: "Utang & Piutang — DompetKu",
  description: "Catat pinjaman, piutang teman, hasil Split Bill, dan riwayat pembayaran cicilan.",
};

export default function DebtsPage() {
  return (
    <ProtectedPage>
      <DebtsView />
    </ProtectedPage>
  );
}
