"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("[DompetKu GlobalError]", error);
  }, [error]);

  return (
    <html lang="id">
      <head>
        <title>Gangguan Sementara — DompetKu</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          backgroundColor: "#f4f5f0",
          color: "#131413",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: "420px",
            borderRadius: "25px",
            border: "2px solid #131413",
            backgroundColor: "#ffffff",
            padding: "32px 24px",
            textAlign: "center",
          }}
        >
          <h1 style={{ margin: "0 0 8px", fontSize: "24px", fontWeight: 600 }}>
            DompetKu mengalami gangguan
          </h1>
          <p
            style={{
              margin: "0 0 24px",
              fontSize: "14px",
              lineHeight: 1.5,
              opacity: 0.8,
            }}
          >
            Terjadi kesalahan tak terduga saat merender aplikasi. Coba muat ulang.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              borderRadius: "25px",
              border: "1px solid #131413",
              backgroundColor: "#a1fea0",
              color: "#131413",
              padding: "10px 24px",
              fontSize: "14px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Muat Ulang
          </button>
        </div>
      </body>
    </html>
  );
}
