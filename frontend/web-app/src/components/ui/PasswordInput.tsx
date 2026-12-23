"use client";

import { useId, useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";

interface PasswordInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  error?: string;
}

/**
 * Masked password input (UX-011):
 * - NEVER trims password value!
 * - Disables autocorrect / autocapitalize.
 * - Inline Eye/EyeOff toggle preserving cursor/text.
 */
export function PasswordInput({
  label,
  error,
  id,
  className = "",
  ...rest
}: PasswordInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const [visible, setVisible] = useState(false);

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={inputId}
        className="block text-sm font-semibold"
        style={{ color: "var(--jm-text-primary)" }}
      >
        {label}
      </label>
      <div className="relative">
        <Lock
          className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2"
          style={{ color: "var(--jm-text-muted)" }}
          aria-hidden="true"
        />
        <input
          {...rest}
          id={inputId}
          type={visible ? "text" : "password"}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-err` : undefined}
          className={`min-h-11 w-full rounded-xl border py-2 pl-11 pr-12 text-base transition-colors ${className}`}
          style={{
            backgroundColor: "var(--jm-surface)",
            borderColor: error ? "var(--jm-status-danger)" : "var(--jm-border-strong)",
            color: "var(--jm-text-primary)",
          }}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg"
          style={{ color: "var(--jm-text-muted)" }}
        >
          {visible ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
      {error && (
        <p
          id={`${inputId}-err`}
          role="alert"
          className="text-xs font-medium"
          style={{ color: "var(--jm-status-danger)" }}
        >
          {error}
        </p>
      )}
    </div>
  );
}
