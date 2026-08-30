// utils/currency.js
// Single source of truth for Naira display on the frontend. Mirrors
// backend/utils/currency.js so the UI and generated reports always agree.

const nairaFormatter = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

export function formatNaira(value) {
  const n = Number(value);
  return nairaFormatter.format(Number.isFinite(n) ? n : 0);
}

/** Round to 2dp for currency, matching backend rounding rules. */
export function roundCurrency(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

/** Round to 3dp for CPI/SPI indices, matching backend rounding rules. */
export function roundIndex(value) {
  return Math.round((Number(value) + Number.EPSILON) * 1000) / 1000;
}
