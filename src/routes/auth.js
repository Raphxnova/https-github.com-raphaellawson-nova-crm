const express = require('express');
const authController = require('../controllers/authController');
const { authRateLimit, registrationRateLimit } = require('../middleware/authRateLimit');

const router = express.Router();

router.post('/register', registrationRateLimit, authController.register);
router.post('/login', authRateLimit, authController.login);

module.exports = router;
