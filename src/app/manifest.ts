import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DompetKu — Terminal Keuangan Pribadi",
    short_name: "DompetKu",
    description:
      "Kelola pendapatan, pengeluaran, multi-dompet, scan struk AI, dan arus kas pribadi secara realtime.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f4f5f0",
    theme_color: "#131413",
    lang: "id",
    categories: ["finance", "productivity"],
    icons: [
      {
        src: "/logo/wallet-coin-logo.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/logo/wallet-coin-logo.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Catat Transaksi",
        short_name: "Catat",
        description: "Buka form catat transaksi baru",
        url: "/transactions?action=new",
      },
      {
        name: "Dashboard",
        short_name: "Dashboard",
        description: "Lihat ringkasan saldo dan arus kas",
        url: "/dashboard",
      },
    ],
  };
}
