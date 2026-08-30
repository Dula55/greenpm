// controllers/evmController.js
// Exposes the EVM engine directly so the frontend "EVM Calculator" tab
// can compute live metrics before a task is even saved (what-if inputs).

const { calculateEVM } = require('../utils/evmCalculations');

function calculate(req, res, next) {
  try {
    const { pv, ev, ac, bac } = req.body;
    for (const [label, val] of [['pv', pv], ['ev', ev], ['ac', ac]]) {
      if (val === undefined || Number.isNaN(Number(val)) || Number(val) < 0) {
        return res.status(400).json({ error: `${label.toUpperCase()} is required and must be a non-negative number.` });
      }
    }
    const result = calculateEVM({ pv, ev, ac, bac: bac !== undefined ? bac : null });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { calculate };
