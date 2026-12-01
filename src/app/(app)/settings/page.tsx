import type { Metadata } from "next";
import { SettingsView } from "@/components/SettingsView";
import { ProtectedPage } from "@/components/ProtectedPage";

export const metadata: Metadata = {
  title: "Pengaturan — DompetKu",
  description: "Atur profil, tanggal gajian, zona waktu, dan target rasio 50/30/20 DompetKu.",
};

export default function SettingsPage() {
  return (
    <ProtectedPage>
      <SettingsView />
    </ProtectedPage>
  );
}
