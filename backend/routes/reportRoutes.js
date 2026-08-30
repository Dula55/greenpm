const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { generateDocx, generatePdf } = require('../controllers/reportController');

router.use(authenticate);

router.get('/projects/:projectId/report/docx', generateDocx);
router.get('/projects/:projectId/report/pdf', generatePdf);

module.exports = router;
