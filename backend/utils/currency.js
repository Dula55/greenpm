// utils/currency.js
// Single source of truth for Naira formatting on the backend (used by
// the PDF/DOCX report generators). The frontend has its own copy in
// frontend/src/utils/currency.js using the same Intl options so the
// UI and generated reports always agree on formatting.

const nairaFormatter = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

function formatNaira(value) {
  const n = Number(value);
  return nairaFormatter.format(Number.isFinite(n) ? n : 0);
}

module.exports = { formatNaira };
