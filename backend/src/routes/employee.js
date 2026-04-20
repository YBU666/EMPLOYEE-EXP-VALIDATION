/**
 * Employee management routes.
 * Employer: register employee (also creates login account), list employees
 * Employee: view own profile
 * Admin: list all
 */
const express = require('express');
const { body, param } = require('express-validator');
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');
const { authenticate } = require('../middleware/auth');
const { roleCheck } = require('../middleware/roleCheck');
const { handleValidation } = require('../middleware/validate');
const { getAdapter } = require('../services/ledger');
const { generateDID, createDIDDocument } = require('../services/did');
const { simulateBiometricHash } = require('../services/biometric');
const { createUser, hasUser } = require('../services/userStore');

const router = express.Router();

/**
 * Derives a username from an email: "alice@acme.com" → "alice"
 * Appends a short suffix if username is already taken.
 */
function deriveUsername(email) {
  return email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
}

function generatePassword() {
  // 10-char random password e.g. "aB3#kP9mXq"
  return crypto.randomBytes(8).toString('base64').slice(0, 10) + '@1';
}

// POST /api/employees — employer registers a new employee + auto-creates login
router.post(
  '/',
  authenticate,
  roleCheck('employer', 'admin'),
  [
    body('name').trim().notEmpty().escape(),
    body('email').isEmail().normalizeEmail(),
    body('department').trim().optional().escape(),
  ],
  handleValidation,
  async (req, res) => {
    try {
      const { name, email, department = '' } = req.body;
      const employerId = req.user.id;

      const id = uuidv4();
      const did = generateDID(`employee:${email}:${id}`);
      const biometricHash = simulateBiometricHash(id);

      // Derive a unique username
      let username = deriveUsername(email);
      if (hasUser(username)) username = `${username}_${id.slice(0, 4)}`;

      // Auto-generate a temporary password
      const tempPassword = generatePassword();

      // Create login account for the employee
      await createUser({
        id,
        did,
        username,
        password: tempPassword,
        role: 'employee',
        name,
        organization: req.user.organization || '',
        biometricHash,
      });

      // Register on ledger
      const adapter = getAdapter();
      const record = await adapter.registerEmployee({ id, did, name, email, department, biometricHash, employerId });
      await adapter.storeDID(did, createDIDDocument(did, { name, role: 'employee', organization: req.user.organization }));
      await adapter.logAudit('registerEmployee', employerId, { employeeId: id, name, username });

      // Return ledger record + login credentials (shown once to employer)
      res.status(201).json({
        employee: record,
        loginCredentials: { username, tempPassword },
      });
    } catch (err) {
      console.error('[Employee] Register error:', err);
      res.status(500).json({ error: 'Failed to register employee' });
    }
  }
);

// GET /api/employees — list employees
router.get('/', authenticate, roleCheck('employer', 'admin'), async (req, res) => {
  try {
    const adapter = getAdapter();
    const employerId = req.user.role === 'admin' ? null : req.user.id;
    const employees = await adapter.queryAllEmployees(employerId);
    res.json({ employees });
  } catch (err) {
    console.error('[Employee] List error:', err);
    res.status(500).json({ error: 'Failed to list employees' });
  }
});

// GET /api/employees/:id — get single employee
router.get(
  '/:id',
  authenticate,
  [param('id').isUUID()],
  handleValidation,
  async (req, res) => {
    try {
      const adapter = getAdapter();
      const employee = await adapter.getEmployee(req.params.id);

      if (req.user.role === 'employee' && employee.id !== req.user.id) {
        return res.status(403).json({ error: 'Access denied' });
      }
      if (req.user.role === 'employer' && employee.employerId !== req.user.id) {
        return res.status(403).json({ error: 'Access denied' });
      }

      res.json({ employee });
    } catch (err) {
      if (err.message.includes('not found')) return res.status(404).json({ error: err.message });
      console.error('[Employee] Get error:', err);
      res.status(500).json({ error: 'Failed to get employee' });
    }
  }
);

module.exports = router;
