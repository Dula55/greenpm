// controllers/taskController.js
const db = require('../config/db');
const logger = require('../utils/logger');
const { calculateEVM, calculateDurationVariance } = require('../utils/evmCalculations');

function listTasksForProject(req, res, next) {
  try {
    const tasks = db.prepare('SELECT * FROM tasks WHERE project_id = ? ORDER BY planned_start ASC').all(req.params.projectId);
    const enriched = tasks.map(t => ({
      ...t,
      evm: calculateEVM({ pv: t.planned_value, ev: t.earned_value, ac: t.actual_cost }),
      duration: calculateDurationVariance({
        plannedDurationDays: t.planned_duration_days,
        actualDurationDays: t.actual_duration_days
      })
    }));
    res.json(enriched);
  } catch (err) {
    next(err);
  }
}

function createTask(req, res, next) {
  try {
    const projectId = req.params.projectId;
    const project = db.prepare('SELECT id FROM projects WHERE id = ?').get(projectId);
    if (!project) return res.status(404).json({ error: 'Project not found.' });

    const {
      name, parent_task_id, depends_on_task_id,
      planned_start, planned_end, actual_start, actual_end,
      planned_duration_days, actual_duration_days,
      planned_value, earned_value, actual_cost,
      percent_complete, status
    } = req.body;

    if (!name || !planned_start || !planned_end) {
      return res.status(400).json({ error: 'name, planned_start and planned_end are required.' });
    }
    for (const [label, val] of [['planned_value', planned_value], ['earned_value', earned_value], ['actual_cost', actual_cost]]) {
      if (val !== undefined && (Number.isNaN(Number(val)) || Number(val) < 0)) {
        return res.status(400).json({ error: `${label} must be a non-negative number.` });
      }
    }

    const info = db.prepare(`
      INSERT INTO tasks (
        project_id, parent_task_id, depends_on_task_id, name,
        planned_start, planned_end, actual_start, actual_end,
        planned_duration_days, actual_duration_days,
        planned_value, earned_value, actual_cost, percent_complete, status
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `).run(
      projectId, parent_task_id || null, depends_on_task_id || null, name,
      planned_start, planned_end, actual_start || null, actual_end || null,
      Number(planned_duration_days) || 0, actual_duration_days !== undefined ? Number(actual_duration_days) : null,
      Number(planned_value) || 0, Number(earned_value) || 0, Number(actual_cost) || 0,
      Number(percent_complete) || 0, status || 'not_started'
    );

    logger.info(`Task created: "${name}" (id=${info.lastInsertRowid}) under project ${projectId}`);
    res.status(201).json(db.prepare('SELECT * FROM tasks WHERE id = ?').get(info.lastInsertRowid));
  } catch (err) {
    next(err);
  }
}

function updateTask(req, res, next) {
  try {
    const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Task not found.' });

    const fields = [
      'name', 'parent_task_id', 'depends_on_task_id', 'planned_start', 'planned_end',
      'actual_start', 'actual_end', 'planned_duration_days', 'actual_duration_days',
      'planned_value', 'earned_value', 'actual_cost', 'percent_complete', 'status'
    ];
    const updates = {};
    for (const f of fields) {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    }
    const setClause = Object.keys(updates).map(f => `${f} = ?`).join(', ');
    if (!setClause) return res.status(400).json({ error: 'No valid fields provided to update.' });

    db.prepare(`UPDATE tasks SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
      .run(...Object.values(updates), req.params.id);

    logger.info(`Task ${req.params.id} updated`);
    res.json(db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id));
  } catch (err) {
    next(err);
  }
}

function deleteTask(req, res, next) {
  try {
    const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Task not found.' });
    db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.id);
    logger.warn(`Task ${req.params.id} ("${existing.name}") deleted`);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

module.exports = { listTasksForProject, createTask, updateTask, deleteTask };
