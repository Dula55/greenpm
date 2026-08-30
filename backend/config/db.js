// config/db.js
// Central SQLite connection (better-sqlite3 = synchronous, fast, and
// avoids callback/promise boilerplate for a project of this size).
// To migrate to PostgreSQL later: swap this module for a `pg.Pool`
// wrapper exposing the same .prepare/.exec-like helper functions used
// in the controllers, or introduce an ORM (Knex/Prisma) - see README
// "Migration Path" section.

const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'greenpm.db');

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Run schema.sql on every boot - CREATE TABLE IF NOT EXISTS makes this idempotent
function initSchema() {
  const schemaPath = path.join(__dirname, '..', 'models', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  db.exec(schemaSql);
  logger.info('Database schema verified/initialized at ' + DB_PATH);
}

initSchema();

module.exports = db;
