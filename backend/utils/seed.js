// utils/seed.js
// Run with: npm run seed
// Populates demo data so the frontend has something to show immediately.
require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const logger = require('./logger');

async function seed() {
  const password_hash = await bcrypt.hash('Password123!', 12);
  const userInfo = db.prepare(`
    INSERT OR IGNORE INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)
  `).run('Demo Admin', 'admin@greenpm.local', password_hash, 'admin');

  const user = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@greenpm.local');

  const projectInfo = db.prepare(`
    INSERT INTO projects (name, location, client, description, start_date, end_date, status, budget_at_completion, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'Keffi Ring Road Upgrade', 'Keffi, Nasarawa State', 'Nasarawa State Ministry of Works',
    'Dualization and drainage upgrade of the Keffi ring road corridor.',
    '2026-01-15', '2026-12-20', 'in_progress', 850000000, user.id
  );
  const projectId = projectInfo.lastInsertRowid;

  const tasks = [
    ['Site Mobilization & Survey', '2026-01-15', '2026-02-05', 21, 20, 15000000, 15000000, 14200000, 100, 'completed'],
    ['Earthworks & Drainage', '2026-02-06', '2026-04-30', 84, 90, 220000000, 195000000, 205000000, 82, 'in_progress'],
    ['Road Base & Sub-base', '2026-05-01', '2026-08-15', 106, null, 310000000, 120000000, 130000000, 35, 'in_progress'],
    ['Asphalt Overlay', '2026-08-16', '2026-11-01', 77, null, 240000000, 0, 0, 0, 'not_started'],
    ['Signage, Lighting & Handover', '2026-11-02', '2026-12-20', 48, null, 65000000, 0, 0, 0, 'not_started']
  ];

  const insertTask = db.prepare(`
    INSERT INTO tasks (project_id, name, planned_start, planned_end, planned_duration_days, actual_duration_days,
      planned_value, earned_value, actual_cost, percent_complete, status)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)
  `);
  for (const [name, ps, pe, pd, ad, pv, ev, ac, pct, status] of tasks) {
    insertTask.run(projectId, name, ps, pe, pd, ad, pv, ev, ac, pct, status);
  }

  db.prepare(`
    INSERT INTO sustainability_metrics (project_id, recorded_date, carbon_footprint_tco2e, waste_diversion_rate, energy_use_kwh, water_use_m3, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(projectId, '2026-08-01', 142.5, 55, 18500, 3200, 'Q2 site sustainability audit');

  logger.info('Seed complete. Login with admin@greenpm.local / Password123!');
  console.log('Seed complete. Demo login: admin@greenpm.local / Password123!');
}

seed().catch(err => {
  logger.error('Seed failed: ' + err.message);
  console.error(err);
  process.exit(1);
});
