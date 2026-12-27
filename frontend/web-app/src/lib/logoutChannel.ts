const LOGOUT_CHANNEL_NAME = "jm-auth-logout";

export type LogoutDoor = "staff" | "citizen";

/**
 * Cross-tab logout broadcast (UX-013):
 * Emits a non-secret logout signal so other open tabs clear sensitive in-memory state immediately
 * and redirect to the matching login door (/staff/login for staff, /login for citizens).
 */
export function broadcastLogout(door: LogoutDoor = "citizen"): void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(LOGOUT_CHANNEL_NAME);
  channel.postMessage({ type: "LOGOUT", door, timestamp: Date.now() });
  channel.close();
}

export function subscribeLogoutBroadcast(onLogout: (door: LogoutDoor) => void): () => void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return () => {};
  }
  const channel = new BroadcastChannel(LOGOUT_CHANNEL_NAME);
  const listener = (event: MessageEvent) => {
    if (event.data && event.data.type === "LOGOUT") {
      const door: LogoutDoor = event.data.door === "staff" ? "staff" : "citizen";
      onLogout(door);
    }
  };
  channel.addEventListener("message", listener);
  return () => {
    channel.removeEventListener("message", listener);
    channel.close();
  };
}
