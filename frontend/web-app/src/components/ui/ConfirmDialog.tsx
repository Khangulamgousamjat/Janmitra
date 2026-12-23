"use client";

import { ActionButton } from "./ActionButton";
import { ModalPortal } from "./ModalPortal";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <ModalPortal open={open} title={title} onClose={onCancel} maxWidthClass="max-w-md">
      <p className="text-sm leading-relaxed" style={{ color: "var(--jm-text-secondary)" }}>
        {description}
      </p>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <ActionButton variant="outline" onClick={onCancel}>
          {cancelLabel}
        </ActionButton>
        <ActionButton
          variant={destructive ? "danger" : "primary"}
          onAction={async () => {
            await onConfirm();
            onCancel();
          }}
        >
          {confirmLabel}
        </ActionButton>
      </div>
    </ModalPortal>
  );
}
