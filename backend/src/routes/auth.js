/**
 * Auth routes: register, login.
 * Supports roles: admin, employer, employee, verifier
 */
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const { v4: uuidv4 } = require('uuid');
const { jwtSecret, jwtExpiry } = require('../config');
const { handleValidation } = require('../middleware/validate');
const { generateDID, createDIDDocument } = require('../services/did');
const { simulateBiometricHash } = require('../services/biometric');
const { getAdapter } = require('../services/ledger');
const { createUser, getUser, hasUser } = require('../services/userStore');

const router = express.Router();

// Seed demo users on startup
const DEMO_USERS = [
  { username: 'admin',     password: 'Admin@123',    role: 'admin',    name: 'System Admin',       organization: 'EMPL Platform' },
  { username: 'employer1', password: 'Employer@123', role: 'employer', name: 'Acme Corp HR',        organization: 'Acme Corp' },
  { username: 'employee1', password: 'Employee@123', role: 'employee', name: 'Alice Johnson',       organization: 'Acme Corp' },
  { username: 'verifier1', password: 'Verifier@123', role: 'verifier', name: 'Background Check Co', organization: 'BGC Inc' },
];

async function seedDemoUsers() {
  const adapter = getAdapter();
  for (const u of DEMO_USERS) {
    const id = uuidv4();
    const did = generateDID(`${u.username}:${id}`);
    const biometricHash = simulateBiometricHash(id);
    await createUser({ id, did, username: u.username, password: u.password, role: u.role, name: u.name, organization: u.organization, biometricHash });
    try {
      await adapter.storeDID(did, createDIDDocument(did, { name: u.name, role: u.role, organization: u.organization }));
    } catch {/* ignore */}
  }
  console.log('[Auth] Demo users seeded:', DEMO_USERS.map((u) => `${u.username}/${u.role}`).join(', '));
}

seedDemoUsers().catch(console.error);

// POST /api/auth/register
router.post(
  '/register',
  [
    body('username').trim().isLength({ min: 3, max: 50 }).escape(),
    body('password').isLength({ min: 8 }),
    body('role').isIn(['employer', 'employee', 'verifier']),
    body('name').trim().notEmpty().escape(),
    body('organization').trim().optional().escape(),
  ],
  handleValidation,
  async (req, res) => {
    try {
      const { username, password, role, name, organization = '' } = req.body;

      if (hasUser(username)) {
        return res.status(409).json({ error: 'Username already taken' });
      }

      const id = uuidv4();
      const did = generateDID(`${username}:${id}`);
      const biometricHash = simulateBiometricHash(id);

      await createUser({ id, did, username, password, role, name, organization, biometricHash });

      const adapter = getAdapter();
      await adapter.storeDID(did, createDIDDocument(did, { name, role, organization }));
      await adapter.logAudit('register', id, { username, role });

      const token = jwt.sign({ id, did, username, role, name, organization }, jwtSecret, { expiresIn: jwtExpiry });
      res.status(201).json({ token, user: { id, did, username, role, name, organization } });
    } catch (err) {
      console.error('[Auth] Register error:', err);
      res.status(500).json({ error: 'Registration failed' });
    }
  }
);

// POST /api/auth/login
router.post(
  '/login',
  [
    body('username').trim().notEmpty().escape(),
    body('password').notEmpty(),
  ],
  handleValidation,
  async (req, res) => {
    try {
      const { username, password } = req.body;
      const user = getUser(username);
      if (!user) return res.status(401).json({ error: 'Invalid credentials' });

      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

      const token = jwt.sign(
        { id: user.id, did: user.did, username: user.username, role: user.role, name: user.name, organization: user.organization },
        jwtSecret,
        { expiresIn: jwtExpiry }
      );

      const adapter = getAdapter();
      await adapter.logAudit('login', user.id, { username, role: user.role });

      res.json({ token, user: { id: user.id, did: user.did, username: user.username, role: user.role, name: user.name, organization: user.organization } });
    } catch (err) {
      console.error('[Auth] Login error:', err);
      res.status(500).json({ error: 'Login failed' });
    }
  }
);

// GET /api/auth/me
const { authenticate } = require('../middleware/auth');
router.get('/me', authenticate, (req, res) => res.json({ user: req.user }));

module.exports = router;
