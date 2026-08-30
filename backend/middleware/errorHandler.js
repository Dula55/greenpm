// middleware/errorHandler.js
// Catches errors thrown/passed via next(err) from any route and returns
// a consistent JSON shape. Keeps stack traces out of API responses in
// production while still logging them server-side for debugging.

const logger = require('../utils/logger');

function notFoundHandler(req, res, next) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  logger.error(`${req.method} ${req.originalUrl} -> ${err.message}\n${err.stack}`);
  const status = err.status || 500;
  const payload = { error: err.message || 'Internal server error' };
  if (process.env.NODE_ENV !== 'production') {
    payload.stack = err.stack;
  }
  res.status(status).json(payload);
}

module.exports = { notFoundHandler, errorHandler };
