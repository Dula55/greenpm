// tests/evm.test.js
// Run with: npm test
// Validates the pure EVM math in utils/evmCalculations.js against known
// PMBOK examples, independent of the database or HTTP layer.

const { expect } = require('chai');
const {
  calculateEVM,
  aggregateEVM,
  calculateDurationVariance,
  calculateSustainabilityScore,
  roundCurrency,
  roundIndex
} = require('../utils/evmCalculations');

describe('EVM Calculation Engine', () => {

  it('matches the spec example: EV=100, AC=80, PV=100 -> CV=20, CPI=1.25', () => {
    const result = calculateEVM({ pv: 100, ev: 100, ac: 80 });
    expect(result.cv).to.equal(20);
    expect(result.cpi).to.equal(1.25);
    expect(result.sv).to.equal(0);
    expect(result.spi).to.equal(1);
  });

  it('correctly identifies an over-budget, behind-schedule project', () => {
    // PV=1,000,000  EV=750,000  AC=900,000
    const result = calculateEVM({ pv: 1000000, ev: 750000, ac: 900000 });
    expect(result.cv).to.equal(-150000);           // over budget
    expect(result.sv).to.equal(-250000);            // behind schedule
    expect(result.cpi).to.be.closeTo(0.833, 0.001);
    expect(result.spi).to.equal(0.75);
    expect(result.costStatus).to.equal('over_budget');
    expect(result.scheduleStatus).to.equal('behind_schedule');
  });

  it('rounds currency values to 2 decimal places', () => {
    const result = calculateEVM({ pv: 100000.456, ev: 100000.456, ac: 90000.111 });
    expect(result.ac).to.equal(90000.11);
    expect(result.cv).to.equal(10000.35);
  });

  it('rounds index values (CPI/SPI) to 3 decimal places', () => {
    const result = calculateEVM({ pv: 3, ev: 1, ac: 3 }); // 1/3 = 0.333333...
    expect(result.cpi).to.equal(0.333);
  });

  it('returns null (not Infinity) for CPI/SPI when AC or PV is zero', () => {
    const result = calculateEVM({ pv: 0, ev: 500000, ac: 0 });
    expect(result.cpi).to.equal(null);
    expect(result.spi).to.equal(null);
  });

  it('computes EAC, ETC and VAC when a BAC is supplied', () => {
    // BAC = 1,000,000; CPI = 1.25 -> EAC = 800,000
    const result = calculateEVM({ pv: 400000, ev: 500000, ac: 400000, bac: 1000000 });
    expect(result.cpi).to.equal(1.25);
    expect(result.eac).to.equal(800000);
    expect(result.etc).to.equal(400000);   // EAC - AC
    expect(result.vac).to.equal(200000);   // BAC - EAC
  });

  it('aggregates EVM across multiple tasks by summing first, then deriving indices (PMI-correct roll-up)', () => {
    const tasks = [
      { planned_value: 100, earned_value: 90, actual_cost: 95 },
      { planned_value: 200, earned_value: 210, actual_cost: 190 }
    ];
    const result = aggregateEVM(tasks, 1000);
    expect(result.pv).to.equal(300);
    expect(result.ev).to.equal(300);
    expect(result.ac).to.equal(285);
    expect(result.cpi).to.be.closeTo(1.053, 0.001);
  });

  it('calculates duration variance in days (actual overrun)', () => {
    const result = calculateDurationVariance({ plannedDurationDays: 30, actualDurationDays: 37 });
    expect(result.durationVarianceDays).to.equal(7);
  });

  it('returns null duration variance when actual duration is not yet known', () => {
    const result = calculateDurationVariance({ plannedDurationDays: 30, actualDurationDays: null });
    expect(result.durationVarianceDays).to.equal(null);
  });

  it('assigns a GREEN sustainability badge for good CPI and high waste diversion', () => {
    const score = calculateSustainabilityScore({ cpi: 1.1, wasteDiversionRate: 70 });
    expect(score.badge).to.equal('GREEN');
  });

  it('assigns a YELLOW sustainability badge for marginal performance', () => {
    const score = calculateSustainabilityScore({ cpi: 0.92, wasteDiversionRate: 45 });
    expect(score.badge).to.equal('YELLOW');
  });

  it('assigns a RED sustainability badge for poor performance', () => {
    const score = calculateSustainabilityScore({ cpi: 0.6, wasteDiversionRate: 10 });
    expect(score.badge).to.equal('RED');
  });

  it('roundCurrency and roundIndex helpers round correctly', () => {
    expect(roundCurrency(1234.5678)).to.equal(1234.57);
    expect(roundIndex(0.123456)).to.equal(0.123);
  });
});
