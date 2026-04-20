/**
 * Zero-Knowledge proof routes.
 * Employee: generate proof (private data stays local)
 * Verifier/Anyone: verify a proof
 */
const express = require('express');
const { body } = require('express-validator');
const crypto = require('crypto');
const { authenticate } = require('../middleware/auth');
const { roleCheck } = require('../middleware/roleCheck');
const { handleValidation } = require('../middleware/validate');
const { getAdapter } = require('../services/ledger');
const { generateProof, verifyProof, calcYearsWorked } = require('../services/zk');

const router = express.Router();

// POST /api/zk/generate — employee generates ZK proof
router.post(
  '/generate',
  authenticate,
  roleCheck('employee', 'admin'),
  [
    body('certId').isUUID(),
    body('minYears').isInt({ min: 0, max: 50 }),
    body('employeeDID').trim().notEmpty(),
  ],
  handleValidation,
  async (req, res) => {
    try {
      const { certId, minYears, employeeDID } = req.body;
      const adapter = getAdapter();

      // Fetch cert to compute years
      const cert = await adapter.getExperience(certId);
      if (cert.status === 'revoked') {
        return res.status(400).json({ error: 'Cannot generate proof for a revoked certificate' });
      }
      if (cert.employeeId !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Can only generate proofs for your own certificates' });
      }

      const yearsWorked = calcYearsWorked(cert.startDate, cert.endDate);

      // Hash private identifiers before passing to ZK service
      const employeeIdHash = crypto.createHash('sha256').update(req.user.id).digest('hex');
      const employerHash = crypto.createHash('sha256').update(cert.employerId).digest('hex');

      const result = await generateProof({ yearsWorked, minYears, employeeIdHash, employerHash });

      // Store proof on ledger (no private data — only proof + public signals)
      await adapter.storeZKProof(result.proofId, {
        proofId: result.proofId,
        proof: result.proof,
        publicSignals: result.publicSignals,
        mode: result.mode,
        meta: result.meta,
        certId,
        subjectDID: employeeDID,
      });

      await adapter.logAudit('generateZKProof', req.user.id, { proofId: result.proofId, certId, minYears });

      res.status(201).json({
        proofId: result.proofId,
        proof: result.proof,
        publicSignals: result.publicSignals,
        mode: result.mode,
        meta: result.meta,
      });
    } catch (err) {
      if (err.message.includes('Insufficient')) return res.status(400).json({ error: err.message });
      if (err.message.includes('not found')) return res.status(404).json({ error: err.message });
      console.error('[ZK] Generate error:', err);
      res.status(500).json({ error: 'Proof generation failed' });
    }
  }
);

// POST /api/zk/verify — verify a ZK proof (no private data needed)
router.post(
  '/verify',
  authenticate,
  [
    body('proofId').isUUID(),
  ],
  handleValidation,
  async (req, res) => {
    try {
      const { proofId } = req.body;
      const adapter = getAdapter();

      const stored = await adapter.getZKProof(proofId);
      const result = await verifyProof({ proof: stored.proof, publicSignals: stored.publicSignals });

      await adapter.logAudit('verifyZKProof', req.user.id, { proofId, valid: result.valid });

      res.json({
        valid: result.valid,
        proofId,
        mode: result.mode,
        meta: stored.meta,
        verifiedAt: result.verifiedAt,
      });
    } catch (err) {
      if (err.message.includes('not found')) return res.status(404).json({ error: err.message });
      console.error('[ZK] Verify error:', err);
      res.status(500).json({ error: 'Proof verification failed' });
    }
  }
);

// GET /api/zk/:proofId — retrieve stored proof
router.get('/:proofId', authenticate, async (req, res) => {
  try {
    const adapter = getAdapter();
    const proof = await adapter.getZKProof(req.params.proofId);
    // Return proof without sensitive metadata
    res.json({
      proofId: proof.proofId,
      proof: proof.proof,
      publicSignals: proof.publicSignals,
      mode: proof.mode,
      meta: proof.meta,
      certId: proof.certId,
    });
  } catch (err) {
    if (err.message.includes('not found')) return res.status(404).json({ error: err.message });
    res.status(500).json({ error: 'Failed to retrieve proof' });
  }
});

module.exports = router;
