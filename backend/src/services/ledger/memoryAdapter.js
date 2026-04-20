/**
 * In-memory ledger adapter with blockchain block structure.
 * Simulates Hyperledger Fabric's block/transaction model for visualization.
 */
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');

// ── Blockchain state ──────────────────────────────────────────────────────────

const chain = [];          // ordered list of blocks
const worldState = {       // current ledger state (key-value)
  employees:   new Map(),
  experiences: new Map(),
  dids:        new Map(),
  zkProofs:    new Map(),
};

const CHANNEL_NAME  = 'empl-channel';
const CHAINCODE_ID  = 'employeecc';
const PEER_ID       = 'peer0.org1.example.com';
const ORDERER_ID    = 'orderer.example.com';
const MSP_ID        = 'Org1MSP';

// Genesis block
chain.push({
  blockNumber: 0,
  blockHash: crypto.createHash('sha256').update('genesis').digest('hex'),
  previousHash: '0000000000000000000000000000000000000000000000000000000000000000',
  dataHash: crypto.createHash('sha256').update('genesis-data').digest('hex'),
  timestamp: new Date().toISOString(),
  channel: CHANNEL_NAME,
  transactions: [],
  txCount: 0,
});

// ── Block helpers ─────────────────────────────────────────────────────────────

function _makeBlock(transactions) {
  const prev = chain[chain.length - 1];
  const blockNumber = prev.blockNumber + 1;
  const dataHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(transactions))
    .digest('hex');
  const blockHash = crypto
    .createHash('sha256')
    .update(`${prev.blockHash}${dataHash}${blockNumber}`)
    .digest('hex');

  const block = {
    blockNumber,
    blockHash,
    previousHash: prev.blockHash,
    dataHash,
    timestamp: new Date().toISOString(),
    channel: CHANNEL_NAME,
    transactions,
    txCount: transactions.length,
  };
  chain.push(block);
  return block;
}

function _makeTx(fn, args, actorId, status = 'VALID') {
  const txId = crypto.createHash('sha256')
    .update(`${fn}:${actorId}:${Date.now()}:${Math.random()}`)
    .digest('hex');
  return {
    txId,
    chaincode: CHAINCODE_ID,
    channel: CHANNEL_NAME,
    fn,
    args: args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))),
    endorsers: [PEER_ID],
    orderer: ORDERER_ID,
    creator: { mspId: MSP_ID, id: actorId },
    status,               // VALID | INVALID
    timestamp: new Date().toISOString(),
  };
}

// Commit a single transaction as a new block (one-tx-per-block for clarity)
function _commit(fn, args, actorId, status = 'VALID') {
  const tx = _makeTx(fn, args, actorId, status);
  _makeBlock([tx]);
  return tx;
}

// ── Audit log (off-chain) ─────────────────────────────────────────────────────

const auditLogs = [];

async function _logAudit(action, actorId, metadata = {}) {
  auditLogs.push({ id: uuidv4(), action, actorId, metadata, timestamp: new Date().toISOString() });
}

// ── Employee ──────────────────────────────────────────────────────────────────

async function registerEmployee(data) {
  const id = data.id || uuidv4();
  const record = {
    id, did: data.did, name: data.name, email: data.email,
    biometricHash: data.biometricHash, employerId: data.employerId,
    status: 'active',
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
  worldState.employees.set(id, record);
  _commit('RegisterEmployee', [id, data.name, data.email], data.employerId);
  await _logAudit('registerEmployee', data.employerId, { employeeId: id });
  return record;
}

async function getEmployee(employeeId) {
  const record = worldState.employees.get(employeeId);
  if (!record) throw new Error(`Employee ${employeeId} not found`);
  return record;
}

async function queryAllEmployees(employerId) {
  const all = [...worldState.employees.values()];
  return employerId ? all.filter((e) => e.employerId === employerId) : all;
}

// ── Experience ────────────────────────────────────────────────────────────────

async function issueExperience(data) {
  const id = data.id || uuidv4();
  const record = {
    id, employeeId: data.employeeId, employerId: data.employerId,
    jobTitle: data.jobTitle, department: data.department,
    startDate: data.startDate, endDate: data.endDate || null,
    skills: data.skills || [], credentialHash: data.credentialHash,
    vcDocument: data.vcDocument, status: 'active',
    issuedAt: new Date().toISOString(), revokedAt: null, revocationReason: null,
  };
  worldState.experiences.set(id, record);
  _commit('IssueExperience', [id, data.employeeId, data.jobTitle, data.credentialHash], data.employerId);
  await _logAudit('issueExperience', data.employerId, { certId: id, employeeId: data.employeeId });
  return record;
}

async function getExperience(certId) {
  const record = worldState.experiences.get(certId);
  if (!record) throw new Error(`Certificate ${certId} not found`);
  return record;
}

async function verifyExperience(certId) {
  const record = worldState.experiences.get(certId);
  if (!record) return { valid: false, reason: 'Certificate not found' };
  if (record.status === 'revoked')
    return { valid: false, reason: record.revocationReason || 'Revoked', certificate: record };
  return { valid: true, certificate: record };
}

async function revokeExperience(certId, reason, revokerId) {
  const record = worldState.experiences.get(certId);
  if (!record) throw new Error(`Certificate ${certId} not found`);
  if (record.status === 'revoked') throw new Error('Certificate already revoked');
  record.status = 'revoked';
  record.revokedAt = new Date().toISOString();
  record.revocationReason = reason;
  worldState.experiences.set(certId, record);
  _commit('RevokeExperience', [certId, reason], revokerId);
  await _logAudit('revokeExperience', revokerId, { certId, reason });
  return record;
}

async function queryExperienceByEmployee(employeeId) {
  return [...worldState.experiences.values()].filter((e) => e.employeeId === employeeId);
}

async function queryExperienceByEmployer(employerId) {
  return [...worldState.experiences.values()].filter((e) => e.employerId === employerId);
}

// ── Audit ─────────────────────────────────────────────────────────────────────

async function logAudit(action, actorId, metadata) {
  await _logAudit(action, actorId, metadata);
}

async function queryAuditLogs({ action, actorId, limit = 100, offset = 0 } = {}) {
  let logs = [...auditLogs];
  if (action)   logs = logs.filter((l) => l.action === action);
  if (actorId)  logs = logs.filter((l) => l.actorId === actorId);
  logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  return logs.slice(offset, offset + limit);
}

// ── DID ───────────────────────────────────────────────────────────────────────

async function storeDID(did, document) {
  worldState.dids.set(did, { ...document, updatedAt: new Date().toISOString() });
  return worldState.dids.get(did);
}

async function resolveDID(did) {
  const doc = worldState.dids.get(did);
  if (!doc) throw new Error(`DID ${did} not found`);
  return doc;
}

// ── ZK ────────────────────────────────────────────────────────────────────────

async function storeZKProof(proofId, proofData) {
  worldState.zkProofs.set(proofId, { ...proofData, storedAt: new Date().toISOString() });
  _commit('StoreZKProof', [proofId, proofData.meta?.minYears], proofData.subjectDID || 'unknown');
  return worldState.zkProofs.get(proofId);
}

async function getZKProof(proofId) {
  const proof = worldState.zkProofs.get(proofId);
  if (!proof) throw new Error(`ZK proof ${proofId} not found`);
  return proof;
}

// ── Blockchain Explorer API ───────────────────────────────────────────────────

async function getChainInfo() {
  const latest = chain[chain.length - 1];
  return {
    channel: CHANNEL_NAME,
    height: chain.length,
    currentBlockHash: latest.blockHash,
    previousBlockHash: latest.previousHash,
    peers: [
      { name: PEER_ID, mspId: MSP_ID, status: 'running', ledgerHeight: chain.length },
    ],
    orderers: [{ name: ORDERER_ID, status: 'running' }],
    chaincodes: [
      { name: CHAINCODE_ID, version: '1.0', channel: CHANNEL_NAME, path: 'chaincode/' },
    ],
  };
}

async function getBlocks({ limit = 10, offset = 0 } = {}) {
  const sorted = [...chain].reverse();
  return {
    total: chain.length,
    blocks: sorted.slice(offset, offset + limit).map((b) => ({
      ...b,
      transactions: b.transactions.map((tx) => ({ ...tx, args: undefined })), // strip args for list view
    })),
  };
}

async function getBlock(blockNumber) {
  const block = chain[parseInt(blockNumber)];
  if (!block) throw new Error(`Block ${blockNumber} not found`);
  return block;
}

async function getTransaction(txId) {
  for (const block of chain) {
    const tx = block.transactions.find((t) => t.txId === txId);
    if (tx) return { ...tx, blockNumber: block.blockNumber, blockHash: block.blockHash };
  }
  throw new Error(`Transaction ${txId} not found`);
}

async function getNetworkStats() {
  const txCount = chain.reduce((sum, b) => sum + b.txCount, 0);
  const actionCounts = {};
  for (const b of chain) {
    for (const tx of b.transactions) {
      actionCounts[tx.fn] = (actionCounts[tx.fn] || 0) + 1;
    }
  }
  return {
    channel: CHANNEL_NAME,
    blockCount: chain.length,
    txCount,
    peerCount: 1,
    chaincodeCount: 1,
    employeeCount: worldState.employees.size,
    certCount: worldState.experiences.size,
    zkProofCount: worldState.zkProofs.size,
    actionCounts,
  };
}

module.exports = {
  registerEmployee, getEmployee, queryAllEmployees,
  issueExperience, getExperience, verifyExperience, revokeExperience,
  queryExperienceByEmployee, queryExperienceByEmployer,
  logAudit, queryAuditLogs,
  storeDID, resolveDID,
  storeZKProof, getZKProof,
  // Explorer
  getChainInfo, getBlocks, getBlock, getTransaction, getNetworkStats,
};
