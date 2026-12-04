"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export type FormModalSize = "sm" | "md" | "lg" | "xl";

const SIZE_CLASSES: Record<FormModalSize, string> = {
  sm: "sm:max-w-sm",
  md: "sm:max-w-md",
  lg: "sm:max-w-xl",
  xl: "sm:max-w-2xl",
};

export interface FormModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: FormModalSize;
  busy?: boolean;
  children: ReactNode;
}

export function FormModal(props: FormModalProps) {
  if (!props.open) return null;
  return <NativeFormDialog {...props} />;
}

export function useNativeModalDialog(
  dialogRef: React.RefObject<HTMLDialogElement | null>,
  busyRef?: React.RefObject<boolean>
) {
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!dialog.open) {
      dialog.showModal();
    }

    // Fallback light-dismiss for browsers without <dialog closedby="any"> (e.g. Safari)
    const supportsClosedBy = "closedBy" in HTMLDialogElement.prototype;
    let pressedOutside = false;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = !busyRef?.current && isOutside(e);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && !busyRef?.current && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    if (!supportsClosedBy) {
      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);
    }

    return () => {
      if (!supportsClosedBy) {
        dialog.removeEventListener("pointerdown", onPointerDown);
        dialog.removeEventListener("pointerup", onPointerUp);
      }
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [dialogRef, busyRef]);
}

function NativeFormDialog({
  onClose,
  title,
  subtitle,
  size = "md",
  busy = false,
  children,
}: FormModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const busyRef = useRef(busy);

  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  useNativeModalDialog(dialogRef, busyRef);

  const closedByAttr = {
    closedby: busy ? "none" : "any",
  } as Record<string, string>;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...closedByAttr}
      onCancel={(e) => {
        if (busy) {
          e.preventDefault();
        }
      }}
      onClose={() => {
        if (!busy) {
          onClose();
        }
      }}
      className={`dk-modal-dialog m-0 mt-auto sm:m-auto w-full sm:w-[calc(100%-2rem)] max-w-none ${SIZE_CLASSES[size]} max-h-[92dvh] rounded-t-[25px] sm:rounded-[25px] border-t border-x sm:border border-ink-black bg-paper-white p-0 text-ink-black overflow-hidden shadow-2xl backdrop:bg-ink-black/60 backdrop:backdrop-blur-[1px]`}
    >
      <div
        aria-hidden="true"
        className="sm:hidden mx-auto mt-2.5 h-1 w-10 rounded-full bg-ink-black/20 shrink-0"
      />

      <div className="flex items-start justify-between gap-3 px-5 sm:px-6 pt-3.5 sm:pt-5 pb-3.5 border-b border-ink-black/15 shrink-0">
        <div className="min-w-0">
          <h1
            id={titleId}
            className="font-display text-2xl sm:text-3xl font-light leading-tight"
          >
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1 font-ui text-xs opacity-70">{subtitle}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            if (!busy) dialogRef.current?.close();
          }}
          disabled={busy}
          aria-label="Tutup modal"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[25px] border border-ink-black hover:bg-eclipse-green cursor-pointer disabled:opacity-50 transition-colors"
        >
          <X size={15} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-5 sm:px-6 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6">
        {children}
      </div>
    </dialog>
  );
}
