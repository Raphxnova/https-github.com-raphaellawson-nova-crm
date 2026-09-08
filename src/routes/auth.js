const express = require('express');
const jwt = require('jsonwebtoken');
const { User } = require('../models');
const authController = require('../controllers/authController');

const router = express.Router();

router.post('/register', authController.register);
router.post('/login', authController.login);

module.exports = router;
