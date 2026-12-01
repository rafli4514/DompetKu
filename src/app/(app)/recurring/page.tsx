import type { Metadata } from "next";
import { RecurringView } from "@/components/RecurringView";
import { ProtectedPage } from "@/components/ProtectedPage";

export const metadata: Metadata = {
  title: "Transaksi Berulang — DompetKu",
  description: "Atur jadwal gaji, sewa kos, listrik, dan langganan bulanan otomatis di DompetKu.",
};

export default function RecurringPage() {
  return (
    <ProtectedPage>
      <RecurringView />
    </ProtectedPage>
  );
}
