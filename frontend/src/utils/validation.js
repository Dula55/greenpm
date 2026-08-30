// utils/validation.js
// Lightweight client-side validation for numeric EVM inputs and dates.
// This is a UX convenience layer only - the backend re-validates
// everything server-side (see controllers/*.js) since client checks
// can always be bypassed.

export function isNonNegativeNumber(value) {
  if (value === '' || value === null || value === undefined) return false;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0;
}

export function validateEvmInputs({ pv, ev, ac }) {
  const errors = {};
  if (!isNonNegativeNumber(pv)) errors.pv = 'PV must be a non-negative number.';
  if (!isNonNegativeNumber(ev)) errors.ev = 'EV must be a non-negative number.';
  if (!isNonNegativeNumber(ac)) errors.ac = 'AC must be a non-negative number.';
  return errors;
}

export function validateProjectForm({ name, start_date, end_date, budget_at_completion }) {
  const errors = {};
  if (!name || !name.trim()) errors.name = 'Project name is required.';
  if (!start_date) errors.start_date = 'Start date is required.';
  if (!end_date) errors.end_date = 'End date is required.';
  if (start_date && end_date && new Date(end_date) < new Date(start_date)) {
    errors.end_date = 'End date cannot be before start date.';
  }
  if (budget_at_completion !== undefined && budget_at_completion !== '' && !isNonNegativeNumber(budget_at_completion)) {
    errors.budget_at_completion = 'Budget must be a non-negative number.';
  }
  return errors;
}

export function validateTaskForm({ name, planned_start, planned_end, planned_value, earned_value, actual_cost }) {
  const errors = {};
  if (!name || !name.trim()) errors.name = 'Task name is required.';
  if (!planned_start) errors.planned_start = 'Planned start date is required.';
  if (!planned_end) errors.planned_end = 'Planned end date is required.';
  if (planned_start && planned_end && new Date(planned_end) < new Date(planned_start)) {
    errors.planned_end = 'Planned end cannot be before planned start.';
  }
  const evmErrors = validateEvmInputs({ pv: planned_value, ev: earned_value, ac: actual_cost });
  return { ...errors, ...evmErrors };
}

export const hasErrors = (errors) => Object.keys(errors).length > 0;
