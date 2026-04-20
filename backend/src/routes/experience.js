/**
 * Experience certificate routes.
 * Employer: issue, revoke
 * Employee: view own certs
 * Verifier: verify cert
 * Admin: view all
 */
const express = require('express');
const { body, param } = require('express-validator');
const { v4: uuidv4 } = require('uuid');
const { authenticate } = require('../middleware/auth');
const { roleCheck } = require('../middleware/roleCheck');
const { handleValidation } = require('../middleware/validate');
const { getAdapter } = require('../services/ledger');
const { createVerifiableCredential, verifyCredentialHash } = require('../services/did');

const router = express.Router();

// POST /api/experience — issue experience certificate
router.post(
  '/',
  authenticate,
  roleCheck('employer', 'admin'),
  [
    body('employeeId').isUUID(),
    body('employeeDID').trim().notEmpty(),
    body('jobTitle').trim().notEmpty().escape(),
    body('department').trim().optional().escape(),
    body('startDate').isISO8601(),
    body('endDate').optional().isISO8601(),
    body('skills').optional().isArray(),
    body('skills.*').optional().trim().escape(),
  ],
  handleValidation,
  async (req, res) => {
    try {
      const { employeeId, employeeDID, jobTitle, department = '', startDate, endDate, skills = [] } = req.body;
      const employerId = req.user.id;
      const issuerDID = req.user.did;

      const credentialData = {
        jobTitle,
        department,
        startDate,
        endDate: endDate || null,
        skills,
        employerName: req.user.organization || req.user.name,
        employerId,
      };

      const { vc, credentialHash } = createVerifiableCredential({
        issuerDID,
        subjectDID: employeeDID,
        credentialData,
      });

      const adapter = getAdapter();
      const cert = await adapter.issueExperience({
        id: uuidv4(),
        employeeId,
        employerId,
        jobTitle,
        department,
        startDate,
        endDate: endDate || null,
        skills,
        credentialHash,
        vcDocument: vc,
      });

      await adapter.logAudit('issueExperience', employerId, { certId: cert.id, employeeId });

      res.status(201).json({ certificate: cert });
    } catch (err) {
      console.error('[Experience] Issue error:', err);
      res.status(500).json({ error: 'Failed to issue certificate' });
    }
  }
);

// GET /api/experience/employee/:employeeId — get certs for an employee
router.get(
  '/employee/:employeeId',
  authenticate,
  [param('employeeId').isUUID()],
  handleValidation,
  async (req, res) => {
    try {
      const { employeeId } = req.params;

      // Employees can only see their own
      if (req.user.role === 'employee' && employeeId !== req.user.id) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const adapter = getAdapter();
      const certs = await adapter.queryExperienceByEmployee(employeeId);
      res.json({ certificates: certs });
    } catch (err) {
      console.error('[Experience] Query by employee error:', err);
      res.status(500).json({ error: 'Failed to query certificates' });
    }
  }
);

// GET /api/experience/employer/:employerId — get certs issued by employer
router.get(
  '/employer/:employerId',
  authenticate,
  roleCheck('employer', 'admin'),
  [param('employerId').isUUID()],
  handleValidation,
  async (req, res) => {
    try {
      const { employerId } = req.params;

      if (req.user.role === 'employer' && employerId !== req.user.id) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const adapter = getAdapter();
      const certs = await adapter.queryExperienceByEmployer(employerId);
      res.json({ certificates: certs });
    } catch (err) {
      console.error('[Experience] Query by employer error:', err);
      res.status(500).json({ error: 'Failed to query certificates' });
    }
  }
);

// GET /api/experience/:certId — get single cert
router.get(
  '/:certId',
  authenticate,
  [param('certId').isUUID()],
  handleValidation,
  async (req, res) => {
    try {
      const adapter = getAdapter();
      const cert = await adapter.getExperience(req.params.certId);
      res.json({ certificate: cert });
    } catch (err) {
      if (err.message.includes('not found')) return res.status(404).json({ error: err.message });
      console.error('[Experience] Get error:', err);
      res.status(500).json({ error: 'Failed to get certificate' });
    }
  }
);

// POST /api/experience/:certId/verify — verify certificate
router.post(
  '/:certId/verify',
  authenticate,
  [param('certId').isUUID()],
  handleValidation,
  async (req, res) => {
    try {
      const adapter = getAdapter();
      const result = await adapter.verifyExperience(req.params.certId);

      // Also verify credential hash if cert exists
      if (result.certificate) {
        const { vcDocument, credentialHash } = result.certificate;
        if (vcDocument && credentialHash) {
          result.hashValid = verifyCredentialHash(vcDocument, credentialHash);
        }
      }

      await adapter.logAudit('verifyExperience', req.user.id, {
        certId: req.params.certId,
        result: result.valid,
      });

      res.json(result);
    } catch (err) {
      console.error('[Experience] Verify error:', err);
      res.status(500).json({ error: 'Verification failed' });
    }
  }
);

// POST /api/experience/:certId/revoke — revoke certificate
router.post(
  '/:certId/revoke',
  authenticate,
  roleCheck('employer', 'admin'),
  [
    param('certId').isUUID(),
    body('reason').trim().notEmpty().escape(),
  ],
  handleValidation,
  async (req, res) => {
    try {
      const adapter = getAdapter();
      const cert = await adapter.getExperience(req.params.certId);

      // Employer can only revoke their own certs
      if (req.user.role === 'employer' && cert.employerId !== req.user.id) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const revoked = await adapter.revokeExperience(req.params.certId, req.body.reason, req.user.id);
      await adapter.logAudit('revokeExperience', req.user.id, { certId: req.params.certId });

      res.json({ certificate: revoked });
    } catch (err) {
      if (err.message.includes('not found')) return res.status(404).json({ error: err.message });
      if (err.message.includes('already revoked')) return res.status(409).json({ error: err.message });
      console.error('[Experience] Revoke error:', err);
      res.status(500).json({ error: 'Failed to revoke certificate' });
    }
  }
);

module.exports = router;
