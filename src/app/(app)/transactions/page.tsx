import type { Metadata } from "next";
import { ProtectedPage } from "@/components/ProtectedPage";
import { TransactionsView } from "@/components/TransactionsView";

export const metadata: Metadata = {
  title: "Transaksi & Transfer — DompetKu",
  description: "Catat pemasukan, pengeluaran, transfer antar dompet, bayar kartu kredit, dan export CSV.",
};

export default function TransactionsPage() {
  return (
    <ProtectedPage
      fallback={
        <div className="rounded-[25px] border border-ink-black p-12 text-center font-mono-label text-xs uppercase tracking-[0.2em]">
          MEMUAT BUKU KAS...
        </div>
      }
    >
      <TransactionsView />
    </ProtectedPage>
  );
}
