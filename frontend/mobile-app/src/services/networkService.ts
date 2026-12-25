import NetInfo, { type NetInfoState } from "@react-native-community/netinfo";

type NetworkListener = (online: boolean, recoveredFromOffline: boolean) => void;

function deriveOnline(state: NetInfoState): boolean {
  if (state.isConnected === false) return false;
  if (state.isInternetReachable === false) return false;
  return true;
}

export class OfflineGuardError extends Error {
  readonly code = "OFFLINE";
  constructor(
    message = "No internet connection. Check Wi-Fi or mobile data and tap Retry.",
  ) {
    super(message);
    this.name = "OfflineGuardError";
  }
}

class NetworkServiceImpl {
  private online = true;
  private listeners = new Set<NetworkListener>();
  private unsubscribeNetInfo: (() => void) | null = null;

  start(): () => void {
    if (this.unsubscribeNetInfo) return () => {};
    this.unsubscribeNetInfo = NetInfo.addEventListener((state) => {
      const next = deriveOnline(state);
      const recovered = !this.online && next;
      const changed = next !== this.online;
      this.online = next;
      if (changed) {
        this.listeners.forEach((fn) => fn(next, recovered));
      }
    });
    return () => {
      this.unsubscribeNetInfo?.();
      this.unsubscribeNetInfo = null;
    };
  }

  subscribe(listener: NetworkListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  isOnline(): boolean {
    return this.online;
  }

  /** Used in unit tests and manual overrides cleanly. */
  setOnlineForTest(next: boolean): void {
    const recovered = !this.online && next;
    this.online = next;
    this.listeners.forEach((fn) => fn(next, recovered));
  }

  async probeNetwork(): Promise<boolean> {
    try {
      const state = await NetInfo.fetch();
      const next = deriveOnline(state);
      const recovered = !this.online && next;
      this.online = next;
      this.listeners.forEach((fn) => fn(next, recovered));
      return next;
    } catch {
      return this.online;
    }
  }

  /** Hard guard blocking offline consequential mutations (Submit, OTP, Change Password, Assign). */
  requireOnline(actionLabel?: string): void {
    if (!this.online) {
      throw new OfflineGuardError(
        actionLabel
          ? `Connect to the internet to ${actionLabel}.`
          : "No internet connection. Check Wi-Fi or mobile data and tap Retry.",
      );
    }
  }
}

export const NetworkService = new NetworkServiceImpl();
