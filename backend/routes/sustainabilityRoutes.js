const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { listMetrics, addMetric, getScore } = require('../controllers/sustainabilityController');

router.use(authenticate);

router.get('/projects/:projectId/sustainability', listMetrics);
router.post('/projects/:projectId/sustainability', authorize('admin', 'project_manager'), addMetric);
router.get('/projects/:projectId/sustainability/score', getScore);

module.exports = router;
