-- =====================================================================
-- GreenPM Database Schema
-- Engine: SQLite (better-sqlite3). Portable to PostgreSQL with minor
-- type changes (INTEGER PRIMARY KEY AUTOINCREMENT -> SERIAL PRIMARY KEY,
-- TEXT CHECK(...) -> native ENUM types, DATETIME -> TIMESTAMP).
-- All monetary columns are stored as REAL (Naira, kobo-precision as
-- decimals) and rounded to 2dp at the application layer.
-- =====================================================================

PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------------
-- USERS: application accounts (JWT auth)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name       TEXT NOT NULL,
    email           TEXT NOT NULL UNIQUE,
    password_hash   TEXT NOT NULL,
    role            TEXT NOT NULL CHECK(role IN ('admin','project_manager','viewer')) DEFAULT 'project_manager',
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------
-- PROJECTS
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS projects (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    name            TEXT NOT NULL,
    location        TEXT,
    client          TEXT,
    description     TEXT,
    start_date      DATE NOT NULL,
    end_date        DATE NOT NULL,
    status          TEXT NOT NULL CHECK(status IN ('planned','in_progress','on_hold','completed','cancelled')) DEFAULT 'planned',
    budget_at_completion REAL NOT NULL DEFAULT 0, -- BAC in NGN
    created_by      INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------
-- TASKS: self-referencing parent_id for WBS/dependency hierarchy
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tasks (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id          INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    parent_task_id      INTEGER REFERENCES tasks(id) ON DELETE CASCADE,
    name                TEXT NOT NULL,
    depends_on_task_id  INTEGER REFERENCES tasks(id) ON DELETE SET NULL, -- finish-to-start dependency
    planned_start       DATE NOT NULL,
    planned_end         DATE NOT NULL,
    actual_start        DATE,
    actual_end          DATE,
    planned_duration_days INTEGER NOT NULL DEFAULT 0,
    actual_duration_days  INTEGER,
    -- EVM raw inputs (NGN)
    planned_value       REAL NOT NULL DEFAULT 0, -- PV
    earned_value        REAL NOT NULL DEFAULT 0, -- EV
    actual_cost         REAL NOT NULL DEFAULT 0, -- AC
    percent_complete    REAL NOT NULL DEFAULT 0 CHECK(percent_complete BETWEEN 0 AND 100),
    status              TEXT NOT NULL CHECK(status IN ('not_started','in_progress','completed','delayed')) DEFAULT 'not_started',
    created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_tasks_parent ON tasks(parent_task_id);

-- ---------------------------------------------------------------------
-- SUSTAINABILITY METRICS: one-to-many, project can log metrics over time
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sustainability_metrics (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id              INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    recorded_date           DATE NOT NULL DEFAULT (date('now')),
    carbon_footprint_tco2e  REAL NOT NULL DEFAULT 0,   -- estimated CO2e tons
    waste_diversion_rate    REAL NOT NULL DEFAULT 0 CHECK(waste_diversion_rate BETWEEN 0 AND 100), -- %
    energy_use_kwh          REAL DEFAULT 0,
    water_use_m3            REAL DEFAULT 0,
    notes                   TEXT,
    created_at              DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_sustain_project ON sustainability_metrics(project_id);

-- ---------------------------------------------------------------------
-- REPORT LOG: audit trail of generated reports (docx / pdf)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS report_log (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id      INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    generated_by    INTEGER REFERENCES users(id) ON DELETE SET NULL,
    report_format   TEXT NOT NULL CHECK(report_format IN ('pdf','docx')),
    file_name       TEXT NOT NULL,
    snapshot_cpi    REAL,
    snapshot_spi    REAL,
    generated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_reportlog_project ON report_log(project_id);
