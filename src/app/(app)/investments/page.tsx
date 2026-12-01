import type { Metadata } from "next";
import { InvestmentsView } from "@/components/InvestmentsView";
import { ProtectedPage } from "@/components/ProtectedPage";

export const metadata: Metadata = {
  title: "Investasi & Pasar — DompetKu",
};

export default function InvestmentsPage() {
  return (
    <ProtectedPage>
      <InvestmentsView />
    </ProtectedPage>
  );
}
