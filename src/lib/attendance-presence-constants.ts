/** Shared presence timing constants (safe for client + server). */
/** Heartbeat while dashboard is open (incl. background tabs). ~60–90s under browser throttle. */
export const PRESENCE_HEARTBEAT_INTERVAL_MS = 60_000;
/** No heartbeat this long ⇒ treat as laptop sleep / shutdown / browser fully closed. */
export const DEFAULT_HEARTBEAT_GRACE_SEC = 300;
export const DEFAULT_IDLE_MINUTES = 10;
