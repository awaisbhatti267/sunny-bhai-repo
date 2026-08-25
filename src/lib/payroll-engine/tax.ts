import type { TaxBracket, TaxSettingsDTO } from "./types";

/** Default PK progressive slabs (matches legacy calcTax). */
export const DEFAULT_TAX_BRACKETS: TaxBracket[] = [
  { limit: 600_000, rate: 0 },
  { limit: 1_200_000, rate: 0.05 },
  { limit: 2_200_000, rate: 0.15 },
  { limit: 3_200_000, rate: 0.25 },
  { limit: 4_100_000, rate: 0.3 },
  { limit: Infinity, rate: 0.35 },
];

export function computeTaxFromSettings(
  monthlyTaxable: number,
  settings: TaxSettingsDTO
): number {
  const taxable = Math.max(0, monthlyTaxable - settings.taxFreeThreshold);

  if (settings.method === "FIXED") {
    return Math.round(settings.fixedMonthlyTax ?? 0);
  }

  if (settings.method === "FLAT") {
    return Math.round(taxable * (settings.flatRate ?? 0));
  }

  const annual = taxable * 12;
  const brackets =
    settings.brackets.length > 0 ? settings.brackets : DEFAULT_TAX_BRACKETS;
  let tax = 0;
  let prev = 0;
  for (const { limit, rate } of brackets) {
    const chunk = Math.min(annual, limit) - prev;
    if (chunk > 0) tax += chunk * rate;
    if (annual <= limit) break;
    prev = limit;
  }
  return Math.round(tax / 12);
}

/** Bridge for legacy hr-rules.calcTax — uses default PK brackets. */
export function calcTaxLegacy(monthlyTaxable: number): number {
  return computeTaxFromSettings(monthlyTaxable, {
    taxYear: new Date().getFullYear(),
    method: "PROGRESSIVE",
    flatRate: null,
    fixedMonthlyTax: null,
    taxFreeThreshold: 0,
    brackets: DEFAULT_TAX_BRACKETS,
  });
}
