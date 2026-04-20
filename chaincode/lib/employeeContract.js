'use strict';

const { Contract } = require('fabric-contract-api');
const crypto = require('crypto');

const PREFIXES = {
  EMPLOYEE: 'EMPLOYEE',
  EXPERIENCE: 'EXPERIENCE',
  AUDIT: 'AUDIT',
  DID: 'DID',
  ZK: 'ZK',
};

/**
 * EmployeeContract — Hyperledger Fabric smart contract for
 * employee experience verification with W3C Verifiable Credentials.
 *
 * MSP enforcement:
 *   - registerEmployee, issueExperience, revokeExperience → employer MSP
 *   - queryAll → any authenticated member
 *   - verifyExperience → any authenticated member
 *   - logAudit → any authenticated member (internal)
 */
class EmployeeContract extends Contract {
  constructor() {
    super('EmployeeContract');
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  async _exists(ctx, key) {
    const data = await ctx.stub.getState(key);
    return data && data.length > 0;
  }

  async _getOrThrow(ctx, key) {
    const data = await ctx.stub.getState(key);
    if (!data || data.length === 0) throw new Error(`Key ${key} does not exist`);
    return JSON.parse(data.toString());
  }

  async _put(ctx, key, obj) {
    obj.updatedAt = new Date().toISOString();
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(obj)));
    return obj;
  }

  _getMSP(ctx) {
    return ctx.clientIdentity.getMSPID();
  }

  _requireMSP(ctx, allowed) {
    const msp = this._getMSP(ctx);
    if (!allowed.includes(msp)) {
      throw new Error(`Access denied for MSP ${msp}. Allowed: ${allowed.join(', ')}`);
    }
  }

  _getCallerId(ctx) {
    return ctx.clientIdentity.getID();
  }

  async _logAudit(ctx, action, actorId, metadata = {}) {
    const txId = ctx.stub.getTxID();
    const timestamp = new Date().toISOString();
    const logKey = `${PREFIXES.AUDIT}:${txId}`;
    await ctx.stub.putState(logKey, Buffer.from(JSON.stringify({
      id: txId,
      action,
      actorId,
      metadata,
      timestamp,
    })));
  }

  // ── Employee ──────────────────────────────────────────────────────────────

  /**
   * RegisterEmployee — called by employer MSP to onboard an employee.
   * @param {string} dataJson - JSON string of employee data
   */
  async RegisterEmployee(ctx, dataJson) {
    this._requireMSP(ctx, ['Org1MSP', 'EmployerMSP']);
    const data = JSON.parse(dataJson);

    if (!data.id || !data.did || !data.name || !data.email) {
      throw new Error('Missing required fields: id, did, name, email');
    }

    const key = `${PREFIXES.EMPLOYEE}:${data.id}`;
    if (await this._exists(ctx, key)) {
      throw new Error(`Employee ${data.id} already exists`);
    }

    const record = {
      ...data,
      docType: 'employee',
      status: 'active',
      createdAt: new Date().toISOString(),
    };

    await this._put(ctx, key, record);
    await this._logAudit(ctx, 'registerEmployee', this._getCallerId(ctx), { employeeId: data.id });
    return JSON.stringify(record);
  }

  async GetEmployee(ctx, employeeIdJson) {
    const employeeId = JSON.parse(employeeIdJson);
    return JSON.stringify(await this._getOrThrow(ctx, `${PREFIXES.EMPLOYEE}:${employeeId}`));
  }

  async QueryAllEmployees(ctx, employerIdJson) {
    const employerId = JSON.parse(employerIdJson);
    const results = [];
    const iterator = await ctx.stub.getStateByRange(
      `${PREFIXES.EMPLOYEE}:`,
      `${PREFIXES.EMPLOYEE}:~`
    );
    for await (const res of iterator) {
      const record = JSON.parse(res.value.toString());
      if (!employerId || record.employerId === employerId) {
        results.push(record);
      }
    }
    return JSON.stringify(results);
  }

  // ── Experience ─────────────────────────────────────────────────────────────

  /**
   * IssueExperience — employer issues a W3C Verifiable Credential.
   */
  async IssueExperience(ctx, dataJson) {
    this._requireMSP(ctx, ['Org1MSP', 'EmployerMSP']);
    const data = JSON.parse(dataJson);

    if (!data.id || !data.employeeId || !data.employerId || !data.jobTitle || !data.startDate) {
      throw new Error('Missing required fields: id, employeeId, employerId, jobTitle, startDate');
    }

    const key = `${PREFIXES.EXPERIENCE}:${data.id}`;
    if (await this._exists(ctx, key)) {
      throw new Error(`Certificate ${data.id} already exists`);
    }

    // Verify employee exists
    await this._getOrThrow(ctx, `${PREFIXES.EMPLOYEE}:${data.employeeId}`);

    const record = {
      ...data,
      docType: 'experience',
      status: 'active',
      issuedAt: new Date().toISOString(),
      revokedAt: null,
      revocationReason: null,
    };

    await this._put(ctx, key, record);
    await this._logAudit(ctx, 'issueExperience', this._getCallerId(ctx), {
      certId: data.id,
      employeeId: data.employeeId,
    });
    return JSON.stringify(record);
  }

  async GetExperience(ctx, certIdJson) {
    const certId = JSON.parse(certIdJson);
    return JSON.stringify(await this._getOrThrow(ctx, `${PREFIXES.EXPERIENCE}:${certId}`));
  }

  async VerifyExperience(ctx, certIdJson) {
    const certId = JSON.parse(certIdJson);
    const key = `${PREFIXES.EXPERIENCE}:${certId}`;

    if (!(await this._exists(ctx, key))) {
      return JSON.stringify({ valid: false, reason: 'Certificate not found' });
    }

    const record = await this._getOrThrow(ctx, key);
    if (record.status === 'revoked') {
      return JSON.stringify({ valid: false, reason: record.revocationReason || 'Revoked', certificate: record });
    }

    // Verify credential hash integrity
    const { vcDocument, credentialHash } = record;
    let hashValid = false;
    if (vcDocument && credentialHash) {
      const computed = crypto.createHash('sha256').update(JSON.stringify(vcDocument)).digest('hex');
      hashValid = computed === credentialHash;
    }

    return JSON.stringify({ valid: true, hashValid, certificate: record });
  }

  /**
   * RevokeExperience — only the issuing employer or admin MSP can revoke.
   */
  async RevokeExperience(ctx, certIdJson, reasonJson, revokerIdJson) {
    this._requireMSP(ctx, ['Org1MSP', 'EmployerMSP', 'AdminMSP']);

    const certId = JSON.parse(certIdJson);
    const reason = JSON.parse(reasonJson);
    const revokerId = JSON.parse(revokerIdJson);

    const key = `${PREFIXES.EXPERIENCE}:${certId}`;
    const record = await this._getOrThrow(ctx, key);

    if (record.status === 'revoked') throw new Error('Certificate already revoked');

    record.status = 'revoked';
    record.revokedAt = new Date().toISOString();
    record.revocationReason = reason;

    await this._put(ctx, key, record);
    await this._logAudit(ctx, 'revokeExperience', this._getCallerId(ctx), { certId, reason, revokerId });
    return JSON.stringify(record);
  }

  async QueryExperienceByEmployee(ctx, employeeIdJson) {
    const employeeId = JSON.parse(employeeIdJson);
    const results = [];
    const iterator = await ctx.stub.getStateByRange(
      `${PREFIXES.EXPERIENCE}:`,
      `${PREFIXES.EXPERIENCE}:~`
    );
    for await (const res of iterator) {
      const record = JSON.parse(res.value.toString());
      if (record.employeeId === employeeId) results.push(record);
    }
    return JSON.stringify(results);
  }

  async QueryExperienceByEmployer(ctx, employerIdJson) {
    const employerId = JSON.parse(employerIdJson);
    const results = [];
    const iterator = await ctx.stub.getStateByRange(
      `${PREFIXES.EXPERIENCE}:`,
      `${PREFIXES.EXPERIENCE}:~`
    );
    for await (const res of iterator) {
      const record = JSON.parse(res.value.toString());
      if (record.employerId === employerId) results.push(record);
    }
    return JSON.stringify(results);
  }

  // ── DID ────────────────────────────────────────────────────────────────────

  async StoreDID(ctx, didJson, documentJson) {
    const did = JSON.parse(didJson);
    const document = JSON.parse(documentJson);
    if (!did.startsWith('did:empl:')) throw new Error('Invalid DID format');
    const key = `${PREFIXES.DID}:${did}`;
    await this._put(ctx, key, document);
    return JSON.stringify(document);
  }

  async ResolveDID(ctx, didJson) {
    const did = JSON.parse(didJson);
    return JSON.stringify(await this._getOrThrow(ctx, `${PREFIXES.DID}:${did}`));
  }

  // ── ZK Proofs ──────────────────────────────────────────────────────────────

  async StoreZKProof(ctx, proofIdJson, proofDataJson) {
    const proofId = JSON.parse(proofIdJson);
    const proofData = JSON.parse(proofDataJson);
    const key = `${PREFIXES.ZK}:${proofId}`;
    if (await this._exists(ctx, key)) throw new Error(`Proof ${proofId} already stored`);
    await this._put(ctx, key, proofData);
    await this._logAudit(ctx, 'storeZKProof', this._getCallerId(ctx), { proofId });
    return JSON.stringify(proofData);
  }

  async GetZKProof(ctx, proofIdJson) {
    const proofId = JSON.parse(proofIdJson);
    return JSON.stringify(await this._getOrThrow(ctx, `${PREFIXES.ZK}:${proofId}`));
  }

  // ── Audit ──────────────────────────────────────────────────────────────────

  async LogAudit(ctx, actionJson, actorIdJson, metadataJson) {
    const action = JSON.parse(actionJson);
    const actorId = JSON.parse(actorIdJson);
    const metadata = JSON.parse(metadataJson);
    await this._logAudit(ctx, action, actorId, metadata);
    return JSON.stringify({ logged: true });
  }

  async QueryAuditLogs(ctx, filtersJson) {
    const filters = JSON.parse(filtersJson);
    const results = [];
    const iterator = await ctx.stub.getStateByRange(
      `${PREFIXES.AUDIT}:`,
      `${PREFIXES.AUDIT}:~`
    );
    for await (const res of iterator) {
      const log = JSON.parse(res.value.toString());
      const matchAction = !filters.action || log.action === filters.action;
      const matchActor = !filters.actorId || log.actorId === filters.actorId;
      if (matchAction && matchActor) results.push(log);
    }
    results.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    const limit = filters.limit || 100;
    const offset = filters.offset || 0;
    return JSON.stringify(results.slice(offset, offset + limit));
  }

  // ── QueryAll (ledger explorer) ─────────────────────────────────────────────

  async QueryAll(ctx) {
    const result = { employees: [], experiences: [], zkProofs: [] };
    const iterator = await ctx.stub.getStateByRange('', '~');
    for await (const res of iterator) {
      const record = JSON.parse(res.value.toString());
      if (res.key.startsWith(PREFIXES.EMPLOYEE)) result.employees.push(record);
      else if (res.key.startsWith(PREFIXES.EXPERIENCE)) result.experiences.push(record);
      else if (res.key.startsWith(PREFIXES.ZK)) result.zkProofs.push(record);
    }
    return JSON.stringify(result);
  }
}

module.exports = EmployeeContract;
