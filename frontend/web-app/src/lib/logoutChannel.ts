const LOGOUT_CHANNEL_NAME = "jm-auth-logout";

/**
 * Cross-tab logout broadcast (UX-013):
 * Emits a non-secret logout signal so other open tabs clear sensitive in-memory state immediately.
 */
export function broadcastLogout(): void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(LOGOUT_CHANNEL_NAME);
  channel.postMessage({ type: "LOGOUT", timestamp: Date.now() });
  channel.close();
}

export function subscribeLogoutBroadcast(onLogout: () => void): () => void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return () => {};
  }
  const channel = new BroadcastChannel(LOGOUT_CHANNEL_NAME);
  const listener = (event: MessageEvent) => {
    if (event.data && event.data.type === "LOGOUT") {
      onLogout();
    }
  };
  channel.addEventListener("message", listener);
  return () => {
    channel.removeEventListener("message", listener);
    channel.close();
  };
}
