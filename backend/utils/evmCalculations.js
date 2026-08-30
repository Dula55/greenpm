// utils/evmCalculations.js
// -----------------------------------------------------------------------
// Pure, side-effect-free Earned Value Management functions.
// Kept isolated from controllers so they are trivially unit-testable
// (see tests/evm.test.js) and reusable from both the REST API and the
// report generator (docx/pdf) without duplicating formulas.
//
// Conventions (per PMI PMBOK):
//   PV  Planned Value        - budgeted cost of work scheduled
//   EV  Earned Value         - budgeted cost of work performed
//   AC  Actual Cost          - actual cost of work performed
//   CV  Cost Variance        = EV - AC        (>0 under budget)
//   SV  Schedule Variance    = EV - PV        (>0 ahead of schedule)
//   CPI Cost Performance Idx = EV / AC        (>1 efficient spending)
//   SPI Sched Performance Idx= EV / PV        (>1 ahead of schedule)
//   EAC Estimate at Completion = BAC / CPI
//   ETC Estimate to Complete = EAC - AC
//   VAC Variance at Completion = BAC - EAC
// -----------------------------------------------------------------------

const CURRENCY_DECIMALS = 2;
const INDEX_DECIMALS = 3;

/** Round to a fixed number of decimals, returning a Number (not a string). */
function roundTo(value, decimals) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return 0;
  const factor = 10 ** decimals;
  return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
}

function roundCurrency(value) {
  return roundTo(value, CURRENCY_DECIMALS);
}

function roundIndex(value) {
  return roundTo(value, INDEX_DECIMALS);
}

/**
 * Compute the full EVM metric set for a single activity/task or an
 * aggregated project roll-up.
 * @param {{pv:number, ev:number, ac:number, bac?:number}} params
 * @returns {object} rounded EVM metrics
 */
function calculateEVM({ pv = 0, ev = 0, ac = 0, bac = null }) {
  pv = Number(pv) || 0;
  ev = Number(ev) || 0;
  ac = Number(ac) || 0;
  const budgetAtCompletion = bac !== null && bac !== undefined ? Number(bac) : null;

  const cv = ev - ac;
  const sv = ev - pv;

  // Guard against division by zero: PMI convention treats CPI/SPI as
  // undefined (not infinite) when the denominator is zero.
  const cpi = ac !== 0 ? ev / ac : null;
  const spi = pv !== 0 ? ev / pv : null;

  let eac = null, etc = null, vac = null;
  if (budgetAtCompletion !== null) {
    eac = cpi && cpi !== 0 ? budgetAtCompletion / cpi : budgetAtCompletion;
    etc = eac - ac;
    vac = budgetAtCompletion - eac;
  }

  return {
    pv: roundCurrency(pv),
    ev: roundCurrency(ev),
    ac: roundCurrency(ac),
    cv: roundCurrency(cv),
    sv: roundCurrency(sv),
    cpi: cpi !== null ? roundIndex(cpi) : null,
    spi: spi !== null ? roundIndex(spi) : null,
    eac: eac !== null ? roundCurrency(eac) : null,
    etc: etc !== null ? roundCurrency(etc) : null,
    vac: vac !== null ? roundCurrency(vac) : null,
    costStatus: cv >= 0 ? 'under_budget' : 'over_budget',
    scheduleStatus: sv >= 0 ? 'ahead_or_on_schedule' : 'behind_schedule'
  };
}

/**
 * Aggregate EVM across an array of tasks (project roll-up) by summing
 * PV/EV/AC first, then deriving indices from the totals - this is the
 * PMI-correct way to roll up (never average the CPI/SPI of children).
 */
function aggregateEVM(tasks = [], bac = null) {
  const totals = tasks.reduce((acc, t) => {
    acc.pv += Number(t.planned_value ?? t.pv ?? 0);
    acc.ev += Number(t.earned_value ?? t.ev ?? 0);
    acc.ac += Number(t.actual_cost ?? t.ac ?? 0);
    return acc;
  }, { pv: 0, ev: 0, ac: 0 });

  return calculateEVM({ ...totals, bac });
}

/** Duration variance in days: planned vs actual (positive = took longer). */
function calculateDurationVariance({ plannedDurationDays = 0, actualDurationDays = null }) {
  const planned = Number(plannedDurationDays) || 0;
  if (actualDurationDays === null || actualDurationDays === undefined) {
    return { plannedDurationDays: planned, actualDurationDays: null, durationVarianceDays: null };
  }
  const actual = Number(actualDurationDays) || 0;
  return {
    plannedDurationDays: planned,
    actualDurationDays: actual,
    durationVarianceDays: actual - planned // positive = overrun
  };
}

/**
 * Sustainability Score badge, combining cost performance (CPI) and
 * carbon intensity into a single traffic-light indicator.
 * Rules (documented for maintainers - tune thresholds in one place):
 *   GREEN  : CPI >= 1.0  AND wasteDiversionRate >= 60%
 *   YELLOW : CPI >= 0.9  AND wasteDiversionRate >= 40%
 *   RED    : anything below the YELLOW thresholds
 */
function calculateSustainabilityScore({ cpi = null, wasteDiversionRate = 0 }) {
  const c = cpi === null ? 1 : cpi; // treat unknown CPI as neutral, don't punish missing cost data
  const w = Number(wasteDiversionRate) || 0;

  if (c >= 1.0 && w >= 60) return { badge: 'GREEN', label: 'On track & sustainable' };
  if (c >= 0.9 && w >= 40) return { badge: 'YELLOW', label: 'Needs attention' };
  return { badge: 'RED', label: 'At risk' };
}

module.exports = {
  roundCurrency,
  roundIndex,
  calculateEVM,
  aggregateEVM,
  calculateDurationVariance,
  calculateSustainabilityScore
};
