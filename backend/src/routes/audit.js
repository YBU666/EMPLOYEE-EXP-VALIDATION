/**
 * Audit log routes — admin only.
 * Provides tamper-evident, append-only audit trail.
 */
const express = require('express');
const { query } = require('express-validator');
const { authenticate } = require('../middleware/auth');
const { roleCheck } = require('../middleware/roleCheck');
const { handleValidation } = require('../middleware/validate');
const { getAdapter } = require('../services/ledger');

const router = express.Router();

// GET /api/audit — query audit logs
router.get(
  '/',
  authenticate,
  roleCheck('admin'),
  [
    query('action').optional({ values: 'falsy' }).trim().escape(),
    query('actorId').optional({ values: 'falsy' }).isUUID(),
    query('limit').optional({ values: 'falsy' }).isInt({ min: 1, max: 500 }).toInt(),
    query('offset').optional({ values: 'falsy' }).isInt({ min: 0 }).toInt(),
  ],
  handleValidation,
  async (req, res) => {
    try {
      const { action, actorId, limit = 100, offset = 0 } = req.query;
      const adapter = getAdapter();
      const logs = await adapter.queryAuditLogs({ action, actorId, limit, offset });
      res.json({ logs, count: logs.length });
    } catch (err) {
      console.error('[Audit] Query error:', err);
      res.status(500).json({ error: 'Failed to query audit logs' });
    }
  }
);

module.exports = router;
