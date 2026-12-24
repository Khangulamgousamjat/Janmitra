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

  const styleByVariant: Record<ActionButtonVariant, React.CSSProperties> = {
    primary: {
      backgroundColor: "var(--jm-primary)",
      color: "var(--jm-text-inverse)",
      borderColor: "transparent",
    },
    secondary: {
      backgroundColor: "var(--jm-bg-almond)",
      color: "var(--jm-text-primary)",
      borderColor: "var(--jm-border-subtle)",
    },
    outline: {
      backgroundColor: "var(--jm-surface)",
      color: "var(--jm-text-primary)",
      borderColor: "var(--jm-border-strong)",
    },
    ghost: {
      backgroundColor: "transparent",
      color: "var(--jm-text-primary)",
      borderColor: "transparent",
    },
    danger: {
      backgroundColor: "var(--jm-status-danger)",
      color: "#ffffff",
      borderColor: "transparent",
    },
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
      } ${isDisabled ? "cursor-not-allowed opacity-55" : "cursor-pointer hover:opacity-95 active:scale-[0.99]"} ${className}`}
      style={styleByVariant[variant]}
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
