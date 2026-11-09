const { randomBytes, scrypt: scryptCallback, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const jwt = require('jsonwebtoken');
const { User } = require('../models');

const scrypt = promisify(scryptCallback);
const MAX_PASSWORD_LENGTH = 1024;
const PASSWORD_KEY_LENGTH = 64;

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await scrypt(password, salt, PASSWORD_KEY_LENGTH);
  return `scrypt:${salt}:${hash.toString('hex')}`;
}

async function verifyPassword(password, storedPassword) {
  if (typeof password !== 'string' || password.length > MAX_PASSWORD_LENGTH || typeof storedPassword !== 'string') {
    return false;
  }

  const match = /^scrypt:([a-f0-9]{32}):([a-f0-9]{128})$/i.exec(storedPassword);
  if (!match) return false;

  const actual = await scrypt(password, match[1], PASSWORD_KEY_LENGTH);
  const expected = Buffer.from(match[2], 'hex');
  return timingSafeEqual(actual, expected);
}

function validEmail(value) {
  return typeof value === 'string'
    && value.length <= 254
    && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

const authController = {
  register: async (req, res) => {
    try {
      const { email, password, firstName, lastName } = req.body || {};

      if (!validEmail(email) || typeof password !== 'string') {
        return res.status(400).json({ error: 'A valid email and password are required' });
      }
      if (password.length < 10 || password.length > MAX_PASSWORD_LENGTH) {
        return res.status(400).json({ error: 'Password must be between 10 and 1024 characters' });
      }
      if ((firstName !== undefined && typeof firstName !== 'string')
        || (lastName !== undefined && typeof lastName !== 'string')) {
        return res.status(400).json({ error: 'Names must be strings' });
      }

      const normalizedEmail = email.trim().toLowerCase();
      const passwordHash = await hashPassword(password);
      const user = await User.create({
        email: normalizedEmail,
        password: passwordHash,
        firstName: firstName?.trim().slice(0, 100),
        lastName: lastName?.trim().slice(0, 100),
      });

      return res.status(201).json({
        message: 'User registered successfully',
        user: { id: user.id, email: user.email },
      });
    } catch (error) {
      if (error.name === 'SequelizeUniqueConstraintError') {
        return res.status(409).json({ error: 'User already exists' });
      }
      return res.status(500).json({ error: 'Registration failed' });
    }
  },

  login: async (req, res) => {
    try {
      const { email, password } = req.body || {};
      if (!validEmail(email) || typeof password !== 'string' || password.length > MAX_PASSWORD_LENGTH) {
        return res.status(400).json({ error: 'A valid email and password are required' });
      }

      const normalizedEmail = email.trim().toLowerCase();
      const user = await User.findOne({ where: { email: normalizedEmail } });
      if (!user || !(await verifyPassword(password, user.password))) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
        return res.status(503).json({ error: 'Authentication is not configured on this server' });
      }

      const token = jwt.sign(
        { id: user.id, email: user.email, role: user.role },
        process.env.JWT_SECRET,
        { algorithm: 'HS256', expiresIn: '1h' }
      );

      return res.json({
        message: 'Login successful',
        token,
        user: { id: user.id, email: user.email },
      });
    } catch {
      return res.status(500).json({ error: 'Login failed' });
    }
  },
};

module.exports = authController;
module.exports.hashPassword = hashPassword;
module.exports.verifyPassword = verifyPassword;
