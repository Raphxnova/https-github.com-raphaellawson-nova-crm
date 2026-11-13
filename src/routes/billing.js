const express = require('express');
const authMiddleware = require('../middleware/auth');
const billingController = require('../controllers/billingController');

const router = express.Router();

// The Stripe webhook is mounted separately in src/index.js, above the JSON
// parser, because signature verification needs the raw request body.
router.get('/status', authMiddleware, billingController.getStatus);

module.exports = router;
