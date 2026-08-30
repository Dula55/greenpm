// server.js
// GreenPM backend entry point.
require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const logger = require('./utils/logger');
const { sanitizeBody } = require('./middleware/sanitize');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

// Fail fast if critical secrets are missing - avoids silently signing
// JWTs with `undefined` in production.
if (!process.env.JWT_SECRET) {
  logger.error('JWT_SECRET is not set. Copy .env.example to .env and set a secret before starting.');
  process.exit(1);
}

// Initializes the SQLite connection and runs schema.sql (see config/db.js)
require('./config/db');

const authRoutes = require('./routes/authRoutes');
const projectRoutes = require('./routes/projectRoutes');
const taskRoutes = require('./routes/taskRoutes');
const evmRoutes = require('./routes/evmRoutes');
const sustainabilityRoutes = require('./routes/sustainabilityRoutes');
const reportRoutes = require('./routes/reportRoutes');

const app = express();

// --- Security middleware -------------------------------------------------
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || '*', credentials: true }));

// Rate limit the whole API to blunt brute-force / abuse (tune per route
// if login needs a stricter limit in production).
const apiLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 500, standardHeaders: true, legacyHeaders: false });
app.use('/api', apiLimiter);

// --- Body parsing + sanitization -----------------------------------------
app.use(express.json({ limit: '2mb' }));
app.use(sanitizeBody); // strips HTML/script content from every string field, mitigates stored XSS

// --- HTTP request logging -------------------------------------------------
app.use(morgan('combined', { stream: { write: (msg) => logger.info(msg.trim()) } }));

// --- Routes ----------------------------------------------------------------
app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'GreenPM API', time: new Date().toISOString() }));

app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api', taskRoutes);            // /api/projects/:projectId/tasks, /api/tasks/:id
app.use('/api/evm', evmRoutes);
app.use('/api', sustainabilityRoutes);  // /api/projects/:projectId/sustainability
app.use('/api', reportRoutes);          // /api/projects/:projectId/report/docx|pdf

app.use(notFoundHandler);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  logger.info(`GreenPM API listening on port ${PORT} (env=${process.env.NODE_ENV || 'development'})`);
});

module.exports = app; // exported for supertest in tests/
