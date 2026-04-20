/**
 * Blockchain Explorer routes — admin only.
 * Exposes block/tx/network data for the Hyperledger Explorer-style UI.
 */
const express = require('express');
const { query, param } = require('express-validator');
const { authenticate } = require('../middleware/auth');
const { roleCheck } = require('../middleware/roleCheck');
const { handleValidation } = require('../middleware/validate');
const { getAdapter } = require('../services/ledger');

const router = express.Router();

// GET /api/explorer/info — channel + peer info
router.get('/info', authenticate, roleCheck('admin'), async (req, res) => {
  try {
    const adapter = getAdapter();
    const info = await adapter.getChainInfo();
    res.json(info);
  } catch (err) {
    res.status(500).json({ error: 'Failed to get chain info' });
  }
});

// GET /api/explorer/stats — dashboard numbers
router.get('/stats', authenticate, roleCheck('admin'), async (req, res) => {
  try {
    const adapter = getAdapter();
    const stats = await adapter.getNetworkStats();
    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

// GET /api/explorer/blocks
router.get(
  '/blocks',
  authenticate,
  roleCheck('admin'),
  [
    query('limit').optional({ values: 'falsy' }).isInt({ min: 1, max: 100 }).toInt(),
    query('offset').optional({ values: 'falsy' }).isInt({ min: 0 }).toInt(),
  ],
  handleValidation,
  async (req, res) => {
    try {
      const adapter = getAdapter();
      const result = await adapter.getBlocks({ limit: req.query.limit || 10, offset: req.query.offset || 0 });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: 'Failed to get blocks' });
    }
  }
);

// GET /api/explorer/blocks/:blockNumber
router.get('/blocks/:blockNumber', authenticate, roleCheck('admin'), async (req, res) => {
  try {
    const adapter = getAdapter();
    const block = await adapter.getBlock(req.params.blockNumber);
    res.json(block);
  } catch (err) {
    if (err.message.includes('not found')) return res.status(404).json({ error: err.message });
    res.status(500).json({ error: 'Failed to get block' });
  }
});

// GET /api/explorer/transactions/:txId
router.get('/transactions/:txId', authenticate, roleCheck('admin'), async (req, res) => {
  try {
    const adapter = getAdapter();
    const tx = await adapter.getTransaction(req.params.txId);
    res.json(tx);
  } catch (err) {
    if (err.message.includes('not found')) return res.status(404).json({ error: err.message });
    res.status(500).json({ error: 'Failed to get transaction' });
  }
});

module.exports = router;
