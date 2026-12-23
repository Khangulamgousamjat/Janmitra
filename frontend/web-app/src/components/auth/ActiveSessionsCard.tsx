"use client";

import { Laptop, LogOut } from "lucide-react";
import { ActionButton } from "@/components/ui/ActionButton";
import type { ActiveSessionItem } from "@/lib/authApi";

interface ActiveSessionsCardProps {
  sessions: ActiveSessionItem[];
  onRevoke: (sessionId: string) => Promise<void>;
  onRevokeOthers: () => Promise<void>;
}

/**
 * Multi-device active sessions table (v7.7 / AU-03).
 * Reflows cleanly to stacked cards on small mobile screens (320px+).
 */
export function ActiveSessionsCard({
  sessions,
  onRevoke,
  onRevokeOthers,
}: ActiveSessionsCardProps) {
  const otherCount = sessions.filter((s) => !s.is_current).length;

  return (
    <section
      className="rounded-2xl border p-6"
      style={{
        backgroundColor: "var(--jm-surface)",
        borderColor: "var(--jm-border-subtle)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold">Active Sessions</h2>
          <p className="mt-0.5 text-xs" style={{ color: "var(--jm-text-muted)" }}>
            Manage devices currently signed into your account.
          </p>
        </div>
        {otherCount > 0 && (
          <ActionButton variant="outline" size="sm" onAction={onRevokeOthers}>
            Sign out other devices ({otherCount})
          </ActionButton>
        )}
      </div>

      <ul className="mt-4 space-y-2.5">
        {sessions.map((sess) => (
          <li
            key={sess.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5"
            style={{
              backgroundColor: "var(--jm-bg-cream)",
              borderColor: "var(--jm-border-subtle)",
            }}
          >
            <div className="flex min-w-0 items-center gap-3">
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: "var(--jm-bg-ginger-cream)", color: "var(--jm-primary)" }}
              >
                <Laptop className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-bold">{sess.device_label}</p>
                  {sess.is_current && (
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      style={{
                        backgroundColor: "var(--jm-status-ok-bg)",
                        color: "var(--jm-status-ok)",
                      }}
                    >
                      Current
                    </span>
                  )}
                </div>
                <p className="tabular-nums text-xs" style={{ color: "var(--jm-text-muted)" }}>
                  Last active: {new Date(sess.last_active_at).toLocaleString()}
                </p>
              </div>
            </div>

            {!sess.is_current && (
              <ActionButton
                variant="danger"
                size="sm"
                onAction={() => onRevoke(sess.id)}
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Revoke</span>
              </ActionButton>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
