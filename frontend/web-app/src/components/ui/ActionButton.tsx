"use client";

import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { ArrowRight, Check, Loader2 } from "lucide-react";

export type ActionButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
export type ActionButtonSize = "sm" | "md" | "lg";

interface ActionButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> {
  variant?: ActionButtonVariant;
  size?: ActionButtonSize;
  showArrow?: boolean;
  isLoading?: boolean;
  children: ReactNode;
  /**
   * Optional async handler. When provided:
   * - Synchronous `isExecutingRef` prevents double-clicks before React re-renders.
   * - Transitions Idle -> Loading -> Success (1200ms check ONLY when promise resolves!) -> Idle.
   */
  onAction?: () => Promise<void> | void;
  onClick?: ButtonHTMLAttributes<HTMLButtonElement>["onClick"];
}

type VisualState = "idle" | "loading" | "success";

const HEIGHT_CLASS: Record<ActionButtonSize, string> = {
  sm: "min-h-9 px-3.5 text-xs",
  md: "min-h-11 px-5 text-sm",
  lg: "min-h-[50px] px-7 text-sm",
};

export function ActionButton({
  variant = "primary",
  size = "md",
  showArrow = false,
  isLoading = false,
  disabled = false,
  type = "button",
  className = "",
  children,
  onAction,
  onClick,
  ...rest
}: ActionButtonProps) {
  const [state, setState] = useState<VisualState>("idle");
  const isExecutingRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleClick: ButtonHTMLAttributes<HTMLButtonElement>["onClick"] = async (event) => {
    if (disabled || isExecutingRef.current) return;
    if (onClick) onClick(event);
    if (!onAction) return;

    isExecutingRef.current = true;
    setState("loading");
    try {
      await onAction();
      setState("success");
      timerRef.current = window.setTimeout(() => {
        setState("idle");
        isExecutingRef.current = false;
      }, 1200);
    } catch {
      setState("idle");
      isExecutingRef.current = false;
    }
  };

  const classByVariant: Record<ActionButtonVariant, string> = {
    primary:
      "border-transparent bg-[var(--jm-primary)] text-[var(--jm-text-inverse)] hover:bg-[var(--jm-primary-hover)]",
    secondary:
      "border-[var(--jm-border-subtle)] bg-[var(--jm-bg-almond)] text-[var(--jm-text-primary)] hover:bg-[#e7d4be]",
    outline:
      "border-[var(--jm-border-strong)] bg-[var(--jm-surface)] text-[var(--jm-text-primary)] hover:border-[var(--jm-primary)] hover:bg-[#f4e9dc]",
    ghost:
      "border-transparent bg-transparent text-[var(--jm-text-primary)] hover:bg-[#f4e9dc]",
    danger:
      "border-transparent bg-[var(--jm-status-danger)] text-white hover:bg-[#7d1b20]",
  };

  const effectiveLoading = isLoading || state === "loading";
  const isDisabled = disabled || effectiveLoading;

  return (
    <button
      {...rest}
      type={type}
      disabled={isDisabled}
      aria-busy={effectiveLoading}
      onClick={handleClick}
      className={`inline-flex max-w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border font-semibold transition-all duration-150 ${
        HEIGHT_CLASS[size]
      } ${classByVariant[variant]} ${isDisabled ? "cursor-not-allowed opacity-55" : "cursor-pointer active:scale-[0.99]"} ${className}`}
    >
      {effectiveLoading && <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />}
      {!effectiveLoading && state === "success" && (
        <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      <span className="inline-flex items-center justify-center gap-2 whitespace-nowrap [&>svg]:shrink-0">
        {children}
      </span>
      {showArrow && !effectiveLoading && state === "idle" && (
        <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-150" aria-hidden="true" />
      )}
    </button>
  );
}
