// controllers/projectController.js
// All queries use `?` placeholders via better-sqlite3's .prepare() -
// this is what prevents SQL injection; user input is NEVER concatenated
// into a SQL string anywhere in this file.

const db = require('../config/db');
const logger = require('../utils/logger');
const { aggregateEVM, calculateEVM, calculateSustainabilityScore } = require('../utils/evmCalculations');

function listProjects(req, res, next) {
  try {
    const projects = db.prepare('SELECT * FROM projects ORDER BY start_date DESC').all();
    res.json(projects);
  } catch (err) {
    next(err);
  }
}

function getProject(req, res, next) {
  try {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found.' });

    const rawTasks = db.prepare('SELECT * FROM tasks WHERE project_id = ? ORDER BY planned_start ASC').all(project.id);
    const sustainability = db.prepare(
      'SELECT * FROM sustainability_metrics WHERE project_id = ? ORDER BY recorded_date DESC'
    ).all(project.id);

    // Attach per-task EVM metrics so the frontend can render a task-level
    // breakdown table without a second round trip.
    const tasks = rawTasks.map(t => ({
      ...t,
      evm: calculateEVM({ pv: t.planned_value, ev: t.earned_value, ac: t.actual_cost })
    }));

    const evmRollup = aggregateEVM(rawTasks, project.budget_at_completion);
    const latestSustainability = sustainability[0] || { carbon_footprint_tco2e: 0, waste_diversion_rate: 0 };
    const sustainabilityScore = calculateSustainabilityScore({
      cpi: evmRollup.cpi,
      wasteDiversionRate: latestSustainability.waste_diversion_rate
    });

    res.json({ ...project, tasks, sustainability, evmRollup, sustainabilityScore });
  } catch (err) {
    next(err);
  }
}

function createProject(req, res, next) {
  try {
    const { name, location, client, description, start_date, end_date, status, budget_at_completion } = req.body;
    if (!name || !start_date || !end_date) {
      return res.status(400).json({ error: 'name, start_date and end_date are required.' });
    }
    if (new Date(end_date) < new Date(start_date)) {
      return res.status(400).json({ error: 'end_date cannot be before start_date.' });
    }

    const info = db.prepare(`
      INSERT INTO projects (name, location, client, description, start_date, end_date, status, budget_at_completion, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      name, location || null, client || null, description || null,
      start_date, end_date, status || 'planned',
      Number(budget_at_completion) || 0, req.user ? req.user.id : null
    );

    logger.info(`Project created: "${name}" (id=${info.lastInsertRowid}) by user ${req.user ? req.user.email : 'unknown'}`);
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json(project);
  } catch (err) {
    next(err);
  }
}

function updateProject(req, res, next) {
  try {
    const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Project not found.' });

    const fields = ['name', 'location', 'client', 'description', 'start_date', 'end_date', 'status', 'budget_at_completion'];
    const updates = {};
    for (const f of fields) {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    }

    const setClause = Object.keys(updates).map(f => `${f} = ?`).join(', ');
    if (!setClause) return res.status(400).json({ error: 'No valid fields provided to update.' });

    const values = Object.values(updates);
    db.prepare(`UPDATE projects SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
      .run(...values, req.params.id);

    logger.info(`Project ${req.params.id} updated by user ${req.user ? req.user.email : 'unknown'}`);
    res.json(db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id));
  } catch (err) {
    next(err);
  }
}

function deleteProject(req, res, next) {
  try {
    const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Project not found.' });

    db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id); // cascades to tasks/metrics/reports
    logger.warn(`Project ${req.params.id} ("${existing.name}") deleted by user ${req.user ? req.user.email : 'unknown'}`);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

module.exports = { listProjects, getProject, createProject, updateProject, deleteProject };
