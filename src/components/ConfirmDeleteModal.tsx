"use client";

import { useState } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { FormModal } from "./FormModal";

export interface ConfirmDeleteModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  title: string;
  itemName?: string;
  description: string;
  confirmLabel?: string;
}

export function ConfirmDeleteModal({
  open,
  onClose,
  onConfirm,
  title,
  itemName,
  description,
  confirmLabel = "Hapus",
}: ConfirmDeleteModalProps) {
  const [deleting, setDeleting] = useState(false);

  const handleConfirm = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <FormModal
      open={open}
      onClose={() => {
        if (!deleting) onClose();
      }}
      title={title}
      size="sm"
      busy={deleting}
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-[20px] border border-ink-black bg-eclipse-green/25 p-3.5">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-ink-black bg-ink-black text-paper-white">
            <AlertTriangle size={15} strokeWidth={1.6} aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            {itemName && (
              <p className="font-ui text-sm font-bold leading-snug break-words">
                {itemName}
              </p>
            )}
            <p className="font-ui text-xs leading-relaxed opacity-85">
              {description}
            </p>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
          <button
            type="button"
            autoFocus
            disabled={deleting}
            onClick={onClose}
            className="rounded-[25px] border border-ink-black bg-paper-white px-5 py-2.5 font-ui text-sm font-medium text-ink-black cursor-pointer disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={() => void handleConfirm()}
            className="inline-flex items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-ink-black px-5 py-2.5 font-ui text-sm font-semibold text-paper-white hover:bg-eclipse-green hover:text-ink-black transition-colors cursor-pointer disabled:opacity-50"
          >
            <Trash2 size={14} strokeWidth={1.6} aria-hidden="true" />
            {deleting ? "Menghapus..." : confirmLabel}
          </button>
        </div>
      </div>
    </FormModal>
  );
}
