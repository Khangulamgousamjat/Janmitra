"use client";

import {
  AlertCircle,
  Clock,
  Inbox,
  SearchX,
  ShieldOff,
  WifiOff,
} from "lucide-react";
import { ActionButton } from "@/components/ui/ActionButton";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { useAppUi } from "@/components/providers/AppUiProvider";

/* 1. EmptyState */
export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div
      className="flex flex-col items-center rounded-2xl border px-6 py-10 text-center"
      style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
    >
      <span
        className="flex h-12 w-12 items-center justify-center rounded-2xl"
        style={{ backgroundColor: "var(--jm-bg-ginger-cream)", color: "var(--jm-primary)" }}
      >
        <Inbox className="h-6 w-6" aria-hidden="true" />
      </span>
      <h3 className="font-display mt-4 text-base font-bold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm" style={{ color: "var(--jm-text-muted)" }}>
        {description}
      </p>
      {actionLabel && onAction && (
        <ActionButton className="mt-5" showArrow onClick={onAction}>
          {actionLabel}
        </ActionButton>
      )}
    </div>
  );
}

/* 2. NoResultsState */
export function NoResultsState({ onClearFilters }: { onClearFilters: () => void }) {
  const { t } = useAppUi();
  return (
    <div
      className="flex flex-col items-center rounded-2xl border px-6 py-10 text-center"
      style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
    >
      <span
        className="flex h-12 w-12 items-center justify-center rounded-2xl"
        style={{ backgroundColor: "var(--jm-bg-almond)", color: "var(--jm-text-primary)" }}
      >
        <SearchX className="h-6 w-6" aria-hidden="true" />
      </span>
      <h3 className="font-display mt-4 text-base font-bold">{t.noResultsTitle}</h3>
      <ActionButton variant="outline" size="sm" className="mt-4" onClick={onClearFilters}>
        {t.clearFilters}
      </ActionButton>
    </div>
  );
}

/* 3. ErrorState (with selectable correlation_id Ref) */
export function ErrorState({
  message,
  correlationId,
  onRetry,
}: {
  message: string;
  correlationId?: string | null;
  onRetry?: () => void;
}) {
  const { t } = useAppUi();
  return (
    <div
      role="alert"
      className="rounded-2xl border p-5"
      style={{
        backgroundColor: "var(--jm-status-danger-bg)",
        borderColor: "var(--jm-status-danger-border)",
        color: "var(--jm-status-danger)",
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-sm font-bold">{message}</p>
            {correlationId && (
              <p className="mt-1 tabular-nums text-xs select-all">
                Ref: {correlationId}
              </p>
            )}
          </div>
        </div>
        {onRetry && (
          <ActionButton variant="outline" size="sm" onClick={onRetry}>
            {t.retry}
          </ActionButton>
        )}
      </div>
    </div>
  );
}

/* 4. FieldError */
export function FieldError({ id, message }: { id?: string; message?: string }) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      className="mt-1 flex items-center gap-1.5 text-xs font-medium"
      style={{ color: "var(--jm-status-danger)" }}
    >
      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}

/* 5. FormErrorSummary (tap/click jumps focus to exact invalid field!) */
export interface FormErrorItem {
  fieldId: string;
  label: string;
  message: string;
}

export function FormErrorSummary({ errors }: { errors: FormErrorItem[] }) {
  if (errors.length === 0) return null;
  const focusField = (fieldId: string) => {
    const el = document.getElementById(fieldId);
    if (el) {
      el.focus();
      el.scrollIntoView?.({ behavior: "smooth", block: "center" });
    }
  };
  return (
    <div
      role="alert"
      className="rounded-xl border p-4"
      style={{
        backgroundColor: "var(--jm-status-danger-bg)",
        borderColor: "var(--jm-status-danger-border)",
        color: "var(--jm-status-danger)",
      }}
    >
      <p className="text-sm font-bold">Please fix the following fields:</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-xs font-medium">
        {errors.map((err) => (
          <li key={err.fieldId}>
            <button
              type="button"
              onClick={() => focusField(err.fieldId)}
              className="underline underline-offset-2 hover:no-underline text-left"
            >
              <strong>{err.label}:</strong> {err.message}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* 6. OfflineBanner */
export function OfflineBanner({ forceVisible = false, onRetry }: { forceVisible?: boolean; onRetry?: () => void }) {
  const { isOnline, t } = useAppUi();
  if (isOnline && !forceVisible) return null;
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold"
      style={{
        backgroundColor: "var(--jm-status-warn-bg)",
        borderColor: "var(--jm-status-warn-border)",
        color: "var(--jm-status-warn)",
      }}
    >
      <span className="inline-flex items-center gap-2">
        <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{t.offlineMessage}</span>
      </span>
      {onRetry && (
        <ActionButton variant="outline" size="sm" onClick={onRetry}>
          {t.retry}
        </ActionButton>
      )}
    </div>
  );
}

/* 7. SlowNetworkNotice (4000ms threshold) */
export function SlowNetworkNotice({ visible }: { visible: boolean }) {
  const { t } = useAppUi();
  if (!visible) return null;
  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium"
      style={{
        backgroundColor: "var(--jm-status-info-bg)",
        borderColor: "var(--jm-status-info-border)",
        color: "var(--jm-status-info)",
      }}
    >
      <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{t.slowNetworkMessage}</span>
    </div>
  );
}

/* 8. PermissionDeniedState (403 — NEVER logs user out!) */
export function PermissionDeniedState({ backAction }: { backAction?: () => void }) {
  const { t } = useAppUi();
  return (
    <div
      role="alert"
      className="flex flex-col items-center rounded-2xl border px-6 py-10 text-center"
      style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
    >
      <span
        className="flex h-12 w-12 items-center justify-center rounded-2xl"
        style={{ backgroundColor: "var(--jm-status-danger-bg)", color: "var(--jm-status-danger)" }}
      >
        <ShieldOff className="h-6 w-6" aria-hidden="true" />
      </span>
      <h3 className="font-display mt-4 text-base font-bold">{t.permissionDeniedTitle}</h3>
      <p className="mt-1 max-w-sm text-sm" style={{ color: "var(--jm-text-muted)" }}>
        {t.permissionDeniedBody}
      </p>
      {backAction && (
        <ActionButton variant="outline" size="sm" className="mt-4" onClick={backAction}>
          Go Back
        </ActionButton>
      )}
    </div>
  );
}

/* 9. SessionExpiredDialog (401 — preserves safe draft!) */
export function SessionExpiredDialog({
  open,
  onSignIn,
  onClose,
}: {
  open: boolean;
  onSignIn: () => void;
  onClose: () => void;
}) {
  const { t } = useAppUi();
  return (
    <ModalPortal open={open} title={t.sessionExpiredTitle} onClose={onClose} maxWidthClass="max-w-md">
      <p className="text-sm leading-relaxed" style={{ color: "var(--jm-text-secondary)" }}>
        {t.sessionExpiredBody}
      </p>
      <div className="mt-6 flex justify-end gap-2">
        <ActionButton variant="outline" onClick={onClose}>
          {t.cancel}
        </ActionButton>
        <ActionButton
          showArrow
          onClick={() => {
            onSignIn();
            onClose();
          }}
        >
          {t.signIn}
        </ActionButton>
      </div>
    </ModalPortal>
  );
}

/* Zero-CLS Shimmer Skeleton */
export function SkeletonCard() {
  return (
    <div
      aria-hidden="true"
      className="rounded-2xl border p-5"
      style={{ backgroundColor: "var(--jm-surface)", borderColor: "var(--jm-border-subtle)" }}
    >
      <div className="jm-skeleton h-3 w-24 rounded-full" />
      <div className="jm-skeleton mt-3 h-5 w-3/4 rounded-full" />
      <div className="jm-skeleton mt-2 h-4 w-1/2 rounded-full" />
    </div>
  );
}
