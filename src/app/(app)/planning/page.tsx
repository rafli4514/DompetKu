import type { Metadata } from "next";
import { PlanningView } from "@/components/PlanningView";
import { ProtectedPage } from "@/components/ProtectedPage";

export const metadata: Metadata = {
  title: "Perencanaan Keuangan — DompetKu",
  description: "Kelola Dana Darurat, Goal Menabung, Wishlist Kanban drag-and-drop, dan Portofolio Investasi.",
};

export default function PlanningPage() {
  return (
    <ProtectedPage>
      <PlanningView />
    </ProtectedPage>
  );
}
