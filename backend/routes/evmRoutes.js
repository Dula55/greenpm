const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { calculate } = require('../controllers/evmController');

router.post('/calculate', authenticate, calculate);

module.exports = router;
