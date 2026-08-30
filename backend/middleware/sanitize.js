// middleware/sanitize.js
// Recursively strips HTML/script content from every string field in
// req.body before it reaches a controller, to prevent stored-XSS via
// project names, task notes, sustainability notes, etc.
// SQL injection is handled separately via parameterized queries
// (see all controllers/*.js - we never string-concatenate SQL).

const sanitizeHtml = require('sanitize-html');

function deepSanitize(value) {
  if (typeof value === 'string') {
    return sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} }).trim();
  }
  if (Array.isArray(value)) {
    return value.map(deepSanitize);
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value)) {
      out[key] = deepSanitize(value[key]);
    }
    return out;
  }
  return value;
}

function sanitizeBody(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = deepSanitize(req.body);
  }
  next();
}

module.exports = { sanitizeBody, deepSanitize };
