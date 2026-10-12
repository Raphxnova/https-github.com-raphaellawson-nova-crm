const jwt = require('jsonwebtoken');
const { randomBytes, scryptSync, timingSafeEqual } = require('node:crypto');
const { User } = require('../models');

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

function verifyPassword(password, storedPassword) {
  if (typeof storedPassword !== 'string') return false;

  // Legacy plaintext hashes are upgraded after a successful login.
  if (!storedPassword.startsWith('scrypt:')) {
    return storedPassword === password;
  }

  const [, salt, expectedHex] = storedPassword.split(':');
  if (!salt || !expectedHex || !/^[a-f0-9]{128}$/i.test(expectedHex)) return false;

  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

const authController = {
  register: async (req, res) => {
    try {
      const { email, password, firstName, lastName } = req.body;

      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
      }
      if (typeof password !== 'string' || password.length < 10) {
        return res.status(400).json({ error: 'Password must be at least 10 characters long' });
      }

      const normalizedEmail = String(email).trim().toLowerCase();
      const existingUser = await User.findOne({ where: { email: normalizedEmail } });
      if (existingUser) {
        return res.status(409).json({ error: 'User already exists' });
      }

      const user = await User.create({
        email: normalizedEmail,
        password: hashPassword(password),
        firstName,
        lastName,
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
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
      }

      const normalizedEmail = String(email).trim().toLowerCase();
      const user = await User.findOne({ where: { email: normalizedEmail } });
      if (!user || !verifyPassword(password, user.password)) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      if (!user.password.startsWith('scrypt:')) {
        await user.update({ password: hashPassword(password) });
      }

      if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
        return res.status(503).json({ error: 'Authentication is not configured on this server' });
      }

      const token = jwt.sign(
        { id: user.id, email: user.email, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: '24h' }
      );

      return res.json({
        message: 'Login successful',
        token,
        user: { id: user.id, email: user.email },
      });
    } catch (error) {
      return res.status(500).json({ error: 'Login failed' });
    }
  },
};

module.exports = authController;
