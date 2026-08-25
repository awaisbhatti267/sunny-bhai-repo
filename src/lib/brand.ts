/** Company brand color helpers (primary / secondary theme). */

/** Platform product identity (marketing + default chrome). */
export const PRODUCT_NAME = "EmpHCM";
export const PRODUCT_FULL_NAME = "EmpHCM";
export const PRODUCT_TAGLINE = "Smart Workforce and Project Management";
export const PRODUCT_DOMAIN = "emphcm.com";
export const PRODUCT_LOGO_LETTER = "E";

export const DEFAULT_PRIMARY = "#2563EB";
export const DEFAULT_SECONDARY = "#0F172A";

const HEX_RE = /^#([0-9A-Fa-f]{6})$/;

export function isHexColor(value: string): boolean {
  return HEX_RE.test(value.trim());
}

export function normalizeHex(
  value: string | null | undefined,
  fallback: string
): string {
  const v = (value ?? "").trim();
  if (isHexColor(v)) return v.toUpperCase();
  return fallback.toUpperCase();
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const h = hex.replace("#", "");
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

function clamp(n: number) {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function rgbToHex(r: number, g: number, b: number) {
  return (
    "#" +
    [r, g, b]
      .map((x) => clamp(x).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

/** Relative luminance 0–1 (sRGB). */
function luminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const lin = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

export function contrastText(bgHex: string): string {
  return luminance(bgHex) > 0.45 ? "#0F172A" : "#FFFFFF";
}

export function darken(hex: string, amount = 0.12): string {
  const { r, g, b } = hexToRgb(hex);
  const f = 1 - amount;
  return rgbToHex(r * f, g * f, b * f);
}

export function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export type BrandColors = {
  primaryColor: string;
  secondaryColor: string;
};

export function resolveBrandColors(
  input?: Partial<BrandColors> | null
): BrandColors {
  return {
    primaryColor: normalizeHex(input?.primaryColor, DEFAULT_PRIMARY),
    secondaryColor: normalizeHex(input?.secondaryColor, DEFAULT_SECONDARY),
  };
}

/** Inline CSS custom properties for the dashboard shell. */
export function brandCssVars(
  input?: Partial<BrandColors> | null
): Record<string, string> {
  const { primaryColor, secondaryColor } = resolveBrandColors(input);
  return {
    "--brand-primary": primaryColor,
    "--brand-secondary": secondaryColor,
    "--brand-primary-hover": darken(primaryColor, 0.12),
    "--brand-primary-soft": hexToRgba(primaryColor, 0.12),
    "--brand-primary-ring": hexToRgba(primaryColor, 0.22),
    "--brand-on-primary": contrastText(primaryColor),
    "--brand-on-secondary": contrastText(secondaryColor),
  };
}

export const BRAND_PRESETS: { label: string; primary: string; secondary: string }[] =
  [
    { label: "EmpHCM Blue", primary: "#2563EB", secondary: "#0F172A" },
    { label: "Teal", primary: "#0D9488", secondary: "#134E4A" },
    { label: "Forest", primary: "#059669", secondary: "#14532D" },
    { label: "Indigo", primary: "#4F46E5", secondary: "#1E1B4B" },
    { label: "Slate", primary: "#475569", secondary: "#0F172A" },
    { label: "Amber", primary: "#D97706", secondary: "#1C1917" },
  ];
