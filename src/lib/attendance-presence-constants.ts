/** Shared presence timing constants (safe for client + server). */
/** Only mounts on attendance pages; 90s + hidden-tab skip keeps pool free for nav. */
export const PRESENCE_HEARTBEAT_INTERVAL_MS = 90_000;
/** No heartbeat this long ⇒ treat as laptop sleep / shutdown (not tab switch). */
export const DEFAULT_HEARTBEAT_GRACE_SEC = 300;
export const DEFAULT_IDLE_MINUTES = 10;
