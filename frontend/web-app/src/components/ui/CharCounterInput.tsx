"use client";

import { useId, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";

interface BaseCounterProps {
  label: string;
  maxLength: number;
  currentLength: number;
  error?: string;
}

export function CharCounterInput({
  label,
  maxLength,
  currentLength,
  error,
  id,
  className = "",
  ...rest
}: BaseCounterProps & InputHTMLAttributes<HTMLInputElement>) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const nearLimit = currentLength >= Math.floor(maxLength * 0.9);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="text-sm font-semibold"
          style={{ color: "var(--jm-text-primary)" }}
        >
          {label}
        </label>
        <span
          className="tabular-nums text-xs font-semibold"
          style={{ color: nearLimit ? "var(--jm-status-warn)" : "var(--jm-text-muted)" }}
        >
          {currentLength}/{maxLength}
        </span>
      </div>
      <input
        {...rest}
        id={inputId}
        maxLength={maxLength}
        aria-invalid={Boolean(error)}
        className={`min-h-11 w-full rounded-xl border px-3.5 py-2 text-base ${className}`}
        style={{
          backgroundColor: "var(--jm-surface)",
          borderColor: error
            ? "var(--jm-status-danger)"
            : nearLimit
              ? "var(--jm-status-warn)"
              : "var(--jm-border-strong)",
          color: "var(--jm-text-primary)",
        }}
      />
      {error && (
        <p role="alert" className="text-xs font-medium" style={{ color: "var(--jm-status-danger)" }}>
          {error}
        </p>
      )}
    </div>
  );
}

export function CharCounterTextarea({
  label,
  maxLength,
  currentLength,
  error,
  id,
  className = "",
  ...rest
}: BaseCounterProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const nearLimit = currentLength >= Math.floor(maxLength * 0.9);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="text-sm font-semibold"
          style={{ color: "var(--jm-text-primary)" }}
        >
          {label}
        </label>
        <span
          className="tabular-nums text-xs font-semibold"
          style={{ color: nearLimit ? "var(--jm-status-warn)" : "var(--jm-text-muted)" }}
        >
          {currentLength}/{maxLength}
        </span>
      </div>
      <textarea
        {...rest}
        id={inputId}
        maxLength={maxLength}
        aria-invalid={Boolean(error)}
        className={`min-h-28 w-full rounded-xl border px-3.5 py-2.5 text-base leading-relaxed ${className}`}
        style={{
          backgroundColor: "var(--jm-surface)",
          borderColor: error
            ? "var(--jm-status-danger)"
            : nearLimit
              ? "var(--jm-status-warn)"
              : "var(--jm-border-strong)",
          color: "var(--jm-text-primary)",
        }}
      />
      {error && (
        <p role="alert" className="text-xs font-medium" style={{ color: "var(--jm-status-danger)" }}>
          {error}
        </p>
      )}
    </div>
  );
}
