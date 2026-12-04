"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  ImageUp,
  Loader2,
  RotateCcw,
  SwitchCamera,
  X,
} from "lucide-react";
import { useNativeModalDialog } from "./FormModal";

export interface CameraCaptureModalProps {
  open: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
}

type FacingMode = "environment" | "user";
type CameraStatus = "starting" | "ready" | "captured" | "error";

export function CameraCaptureModal({
  open,
  onClose,
  onCapture,
}: CameraCaptureModalProps) {
  if (!open) return null;
  return <CameraCaptureDialog onClose={onClose} onCapture={onCapture} />;
}

function CameraCaptureDialog({
  onClose,
  onCapture,
}: {
  onClose: () => void;
  onCapture: (file: File) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement>(null);
  const capturedUrlRef = useRef<string | null>(null);

  const [facingMode, setFacingMode] = useState<FacingMode>("environment");
  const [status, setStatus] = useState<CameraStatus>("starting");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [restartToken, setRestartToken] = useState(0);

  const stopStream = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const revokeCapturedUrl = useCallback(() => {
    if (capturedUrlRef.current) {
      URL.revokeObjectURL(capturedUrlRef.current);
      capturedUrlRef.current = null;
    }
  }, []);

  const closedRef = useRef(false);
  const handleClose = useCallback(() => {
    if (closedRef.current) return;
    closedRef.current = true;
    stopStream();
    revokeCapturedUrl();
    onClose();
  }, [stopStream, revokeCapturedUrl, onClose]);

  // Open in native top-layer <dialog> (automatically stacks above any parent modal & handles Esc/Back)
  useNativeModalDialog(dialogRef);

  // Start / restart live camera stream
  useEffect(() => {
    let cancelled = false;

    const startCamera = async () => {
      stopStream();

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== "function"
      ) {
        await Promise.resolve();
        if (!cancelled) {
          setStatus("error");
          setErrorMsg(
            "Browser tidak mendukung kamera langsung di halaman ini (pastikan akses lewat HTTPS atau localhost). Gunakan kamera bawaan di bawah."
          );
        }
        return;
      }

      const tryConstraints = async (): Promise<MediaStream> => {
        try {
          return await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: facingMode },
              width: { ideal: 1600 },
              height: { ideal: 1200 },
            },
            audio: false,
          });
        } catch {
          // Fallback for desktop webcams that reject facingMode constraints
          return await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }
      };

      try {
        const stream = await tryConstraints();
        if (cancelled) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }

        streamRef.current = stream;
        const videoEl = videoRef.current;
        if (videoEl) {
          videoEl.srcObject = stream;
          await videoEl.play().catch(() => {});
        }
        if (!cancelled) {
          setStatus("ready");
        }
      } catch (err) {
        if (cancelled) return;
        const name = err instanceof Error ? err.name : "";
        let friendly =
          "Tidak bisa mengakses kamera. Pastikan izin kamera aktif atau gunakan kamera bawaan.";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          friendly =
            "Izin kamera ditolak oleh browser. Aktifkan izin kamera di address bar atau pakai tombol Kamera Bawaan di bawah.";
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          friendly =
            "Kamera tidak ditemukan pada perangkat ini. Kamu bisa unggah foto struk dari galeri.";
        } else if (name === "NotReadableError" || name === "TrackStartError") {
          friendly =
            "Kamera sedang dipakai aplikasi lain. Tutup aplikasi tersebut lalu coba lagi.";
        }
        setStatus("error");
        setErrorMsg(friendly);
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [facingMode, restartToken, stopStream]);

  // Cleanup captured object URL on unmount
  useEffect(() => {
    return () => {
      revokeCapturedUrl();
    };
  }, [revokeCapturedUrl]);

  const handleShutter = () => {
    const videoEl = videoRef.current;
    if (!videoEl || status !== "ready") return;

    const srcWidth = videoEl.videoWidth || 1280;
    const srcHeight = videoEl.videoHeight || 960;
    const maxDim = 1600;
    let outW = srcWidth;
    let outH = srcHeight;
    if (outW > maxDim || outH > maxDim) {
      const ratio = Math.min(maxDim / outW, maxDim / outH);
      outW = Math.round(outW * ratio);
      outH = Math.round(outH * ratio);
    }

    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Always capture un-mirrored so receipt text stays readable for OCR
    ctx.drawImage(videoEl, 0, 0, outW, outH);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        stopStream();
        revokeCapturedUrl();
        const url = URL.createObjectURL(blob);
        capturedUrlRef.current = url;
        setCapturedBlob(blob);
        setCapturedUrl(url);
        setStatus("captured");
      },
      "image/jpeg",
      0.88
    );
  };

  const handleRetake = () => {
    revokeCapturedUrl();
    setCapturedUrl(null);
    setCapturedBlob(null);
    setErrorMsg(null);
    setStatus("starting");
    setRestartToken((n) => n + 1);
  };

  const handleSwitchCamera = () => {
    setErrorMsg(null);
    setStatus("starting");
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
  };

  const handleConfirmPhoto = () => {
    if (!capturedBlob) return;
    const file = new File(
      [capturedBlob],
      `struk-kamera-${Date.now()}.jpg`,
      { type: "image/jpeg" }
    );
    handleClose();
    onCapture(file);
  };

  const handleNativeFallbackChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    handleClose();
    onCapture(file);
  };

  const closedByAttr = { closedby: "any" } as Record<string, string>;

  return (
    <dialog
      ref={dialogRef}
      aria-label="Mode kamera scan struk"
      {...closedByAttr}
      onClose={handleClose}
      className="dk-modal-dialog m-0 mt-auto sm:m-auto w-full sm:w-[calc(100%-2rem)] max-w-none sm:max-w-lg max-h-[94dvh] rounded-t-[25px] sm:rounded-[25px] border-t border-x sm:border border-ink-black bg-paper-white p-0 text-ink-black overflow-hidden shadow-2xl backdrop:bg-ink-black/75 backdrop:backdrop-blur-[1px]"
    >
      <input
        ref={nativeCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleNativeFallbackChange}
        className="hidden"
      />

      <div
        aria-hidden="true"
        className="sm:hidden mx-auto mt-2.5 h-1 w-10 rounded-full bg-ink-black/20 shrink-0"
      />

      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-ink-black/15 shrink-0">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-light leading-tight">
            Foto Struk Langsung
          </h1>
            <p className="font-ui text-xs opacity-70">
              {status === "captured"
                ? "Pastikan tulisan & total struk terbaca jelas."
                : "Posisikan struk di dalam bingkai lalu jepret."}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup mode kamera"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[25px] border border-ink-black hover:bg-eclipse-green cursor-pointer"
          >
            <X size={15} strokeWidth={1.5} />
          </button>
        </div>

        {/* Camera Viewfinder / Captured Preview Stage */}
        <div className="relative bg-ink-black flex items-center justify-center aspect-[3/4] sm:aspect-[4/3] max-h-[60dvh] w-full overflow-hidden">
          {status === "captured" && capturedUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={capturedUrl}
              alt="Hasil foto struk"
              className="h-full w-full object-contain"
            />
          ) : (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`h-full w-full object-cover ${
                facingMode === "user" ? "-scale-x-100" : ""
              } ${status === "ready" ? "opacity-100" : "opacity-0"}`}
            />
          )}

          {/* Subtle receipt framing brackets when live */}
          {status === "ready" && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-6 sm:inset-8"
            >
              <span className="absolute left-0 top-0 h-7 w-7 border-l-2 border-t-2 border-eclipse-green rounded-tl-xl" />
              <span className="absolute right-0 top-0 h-7 w-7 border-r-2 border-t-2 border-eclipse-green rounded-tr-xl" />
              <span className="absolute bottom-0 left-0 h-7 w-7 border-b-2 border-l-2 border-eclipse-green rounded-bl-xl" />
              <span className="absolute bottom-0 right-0 h-7 w-7 border-b-2 border-r-2 border-eclipse-green rounded-br-xl" />
            </div>
          )}

          {/* Starting overlay */}
          {status === "starting" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 text-paper-white p-6 text-center">
              <Loader2 size={28} className="animate-spin text-eclipse-green" />
              <p className="font-ui text-sm font-medium">Menyalakan kamera...</p>
            </div>
          )}

          {/* Error overlay */}
          {status === "error" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-paper-white p-6 text-center">
              <Camera size={32} strokeWidth={1.35} className="text-eclipse-green" />
              <p className="font-ui text-sm leading-relaxed max-w-sm">
                {errorMsg}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleRetake}
                  className="inline-flex items-center gap-1.5 rounded-[25px] border border-paper-white/40 px-4 py-2 font-ui text-xs font-medium text-paper-white hover:bg-paper-white/15 cursor-pointer"
                >
                  <RotateCcw size={13} strokeWidth={1.75} /> Coba Lagi
                </button>
                <button
                  type="button"
                  onClick={() => nativeCameraInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-4 py-2 font-ui text-xs font-semibold text-ink-black cursor-pointer"
                >
                  <ImageUp size={13} strokeWidth={1.75} /> Kamera Bawaan / Galeri
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Controls Footer */}
        <div className="px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 border-t border-ink-black/15 bg-paper-white shrink-0">
          {status === "captured" ? (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleRetake}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-paper-white px-4 py-3 font-ui text-sm font-medium text-ink-black hover:bg-eclipse-green/35 cursor-pointer"
              >
                <RotateCcw size={15} strokeWidth={1.75} /> Foto Ulang
              </button>
              <button
                type="button"
                onClick={handleConfirmPhoto}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-3 font-ui text-sm font-bold text-ink-black hover:shadow-[inset_0_0_0_1px_#000000] cursor-pointer"
              >
                <Check size={16} strokeWidth={2} /> Scan Struk Ini
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => nativeCameraInputRef.current?.click()}
                title="Gunakan kamera bawaan perangkat atau pilih file"
                className="inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2.5 font-ui text-xs font-medium text-ink-black hover:bg-eclipse-green/35 cursor-pointer"
              >
                <ImageUp size={15} strokeWidth={1.5} aria-hidden="true" />
                <span>Galeri</span>
              </button>

              <button
                type="button"
                disabled={status !== "ready"}
                onClick={handleShutter}
                aria-label="Jepret foto struk"
                className="inline-flex h-14 w-14 items-center justify-center rounded-full border-2 border-ink-black bg-eclipse-green text-ink-black shadow-md active:scale-95 transition-transform cursor-pointer disabled:opacity-40"
              >
                <Camera size={24} strokeWidth={1.75} />
              </button>

              <button
                type="button"
                disabled={status === "starting"}
                onClick={handleSwitchCamera}
                aria-label="Ganti kamera depan atau belakang"
                title="Ganti kamera depan / belakang"
                className="inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2.5 font-ui text-xs font-medium text-ink-black hover:bg-eclipse-green/35 cursor-pointer disabled:opacity-40"
              >
                <SwitchCamera size={15} strokeWidth={1.5} aria-hidden="true" />
                <span>Putar</span>
              </button>
            </div>
          )}
        </div>
    </dialog>
  );
}
