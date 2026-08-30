// controllers/sustainabilityController.js
const db = require('../config/db');
const logger = require('../utils/logger');
const { aggregateEVM, calculateSustainabilityScore } = require('../utils/evmCalculations');

function listMetrics(req, res, next) {
  try {
    const rows = db.prepare(
      'SELECT * FROM sustainability_metrics WHERE project_id = ? ORDER BY recorded_date DESC'
    ).all(req.params.projectId);
    res.json(rows);
  } catch (err) {
    next(err);
  }
}

function addMetric(req, res, next) {
  try {
    const projectId = req.params.projectId;
    const project = db.prepare('SELECT id FROM projects WHERE id = ?').get(projectId);
    if (!project) return res.status(404).json({ error: 'Project not found.' });

    const { recorded_date, carbon_footprint_tco2e, waste_diversion_rate, energy_use_kwh, water_use_m3, notes } = req.body;

    if (waste_diversion_rate !== undefined && (waste_diversion_rate < 0 || waste_diversion_rate > 100)) {
      return res.status(400).json({ error: 'waste_diversion_rate must be between 0 and 100.' });
    }

    const info = db.prepare(`
      INSERT INTO sustainability_metrics
        (project_id, recorded_date, carbon_footprint_tco2e, waste_diversion_rate, energy_use_kwh, water_use_m3, notes)
      VALUES (?, COALESCE(?, date('now')), ?, ?, ?, ?, ?)
    `).run(
      projectId, recorded_date || null,
      Number(carbon_footprint_tco2e) || 0, Number(waste_diversion_rate) || 0,
      Number(energy_use_kwh) || 0, Number(water_use_m3) || 0, notes || null
    );

    logger.info(`Sustainability metric logged for project ${projectId} (id=${info.lastInsertRowid})`);
    res.status(201).json(db.prepare('SELECT * FROM sustainability_metrics WHERE id = ?').get(info.lastInsertRowid));
  } catch (err) {
    next(err);
  }
}

/** GET /api/projects/:projectId/sustainability/score */
function getScore(req, res, next) {
  try {
    const projectId = req.params.projectId;
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
    if (!project) return res.status(404).json({ error: 'Project not found.' });

    const tasks = db.prepare('SELECT * FROM tasks WHERE project_id = ?').all(projectId);
    const latest = db.prepare(
      'SELECT * FROM sustainability_metrics WHERE project_id = ? ORDER BY recorded_date DESC LIMIT 1'
    ).get(projectId);

    const evmRollup = aggregateEVM(tasks, project.budget_at_completion);
    const score = calculateSustainabilityScore({
      cpi: evmRollup.cpi,
      wasteDiversionRate: latest ? latest.waste_diversion_rate : 0
    });

    res.json({ evmRollup, latestMetric: latest || null, sustainabilityScore: score });
  } catch (err) {
    next(err);
  }
}

module.exports = { listMetrics, addMetric, getScore };
