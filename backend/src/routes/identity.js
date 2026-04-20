/**
 * Identity / DID routes.
 * Anyone authenticated can resolve a DID.
 * DID documents contain no sensitive data.
 */
const express = require('express');
const { param } = require('express-validator');
const { authenticate } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');
const { getAdapter } = require('../services/ledger');

const router = express.Router();

// GET /api/identity/:did — resolve DID document
router.get(
  '/:did',
  authenticate,
  async (req, res) => {
    try {
      const did = decodeURIComponent(req.params.did);
      if (!did.startsWith('did:empl:')) {
        return res.status(400).json({ error: 'Invalid DID format. Expected did:empl:<hash>' });
      }

      const adapter = getAdapter();
      const didDocument = await adapter.resolveDID(did);
      res.json({ didDocument });
    } catch (err) {
      if (err.message.includes('not found')) return res.status(404).json({ error: err.message });
      console.error('[Identity] Resolve error:', err);
      res.status(500).json({ error: 'Failed to resolve DID' });
    }
  }
);

module.exports = router;
