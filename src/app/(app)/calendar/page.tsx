import type { Metadata } from "next";
import { CalendarView } from "@/components/CalendarView";
import { ProtectedPage } from "@/components/ProtectedPage";

export const metadata: Metadata = {
  title: "Kalender & Grafik — DompetKu",
  description: "Pantau arus kas harian di kalender bulanan dan analisis grafik pengeluaran DompetKu.",
};

export default function CalendarPage() {
  return (
    <ProtectedPage>
      <CalendarView />
    </ProtectedPage>
  );
}
