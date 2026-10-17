/**
 * Verify admin manual HH:mm is stored as company wall-clock time.
 * Run: npx tsx scripts/test-manual-attendance-time.ts
 */
import {
  combineDateAndTimeInTimezone,
  formatTimeInTimezone,
  DEFAULT_COMPANY_TIMEZONE,
} from "../src/lib/timezone-display";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

const tz = DEFAULT_COMPANY_TIMEZONE;
const dateKey = "2026-10-18";

// Old bug: `new Date("2026-10-18T09:00:00")` under TZ=UTC → displays 2:00 pm Karachi
const utcServerStyle = new Date(`${dateKey}T09:00:00`);
const fixed = combineDateAndTimeInTimezone(dateKey, "09:00", tz);
assert(!!fixed, "combine returned null");

const shown = formatTimeInTimezone(fixed!, tz);
console.log("Company TZ:", tz);
console.log("Admin entered:", "09:00");
console.log("Stored ISO:", fixed!.toISOString());
console.log("Display Karachi:", shown);
console.log(
  "Naive/local-parse ISO (server-dependent):",
  utcServerStyle.toISOString()
);
console.log(
  "Naive display Karachi:",
  formatTimeInTimezone(utcServerStyle, tz)
);

const hourPart = shown.replace(/\s/g, "").toLowerCase();
assert(
  hourPart.includes("9:00") || hourPart.includes("09:00"),
  `Expected 9:00 display, got ${shown}`
);

// Also 18:00 checkout
const out = combineDateAndTimeInTimezone(dateKey, "18:00", tz)!;
const outShown = formatTimeInTimezone(out, tz);
console.log("Checkout display:", outShown);
assert(
  outShown.replace(/\s/g, "").toLowerCase().includes("6:00") ||
    outShown.replace(/\s/g, "").toLowerCase().includes("18:00"),
  `Expected 6:00/18:00 display, got ${outShown}`
);

const spanH = (out.getTime() - fixed!.getTime()) / 36e5;
assert(Math.abs(spanH - 9) < 0.01, `Expected 9h span, got ${spanH}`);

console.log("\nPASS: manual 09:00 → shows 09:00 in Asia/Karachi");
