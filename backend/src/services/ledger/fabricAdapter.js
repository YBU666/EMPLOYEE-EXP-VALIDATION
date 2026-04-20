/**
 * Hyperledger Fabric ledger adapter.
 * Connects to Fabric peer via gRPC and invokes/queries the employeecc chaincode.
 * Falls back gracefully: if fabric-network package is missing, throws a clear error.
 */
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const config = require('../../config');

let gateway = null;
let contract = null;

async function _getContract() {
  if (contract) return contract;

  let fabricNetwork;
  try {
    fabricNetwork = require('@hyperledger/fabric-gateway');
  } catch {
    throw new Error(
      'Fabric mode requires @hyperledger/fabric-gateway. Run: npm install @hyperledger/fabric-gateway @grpc/grpc-js'
    );
  }

  const { connect, hash, signers } = fabricNetwork;
  const grpc = require('@grpc/grpc-js');

  const { peerEndpoint, tlsCertPath, certPath, keyPath, mspId, channelName, chaincodeName } =
    config.fabric;

  const tlsCert = fs.readFileSync(tlsCertPath);
  const credentials = grpc.credentials.createSsl(tlsCert);
  const client = new grpc.Client(peerEndpoint, credentials);

  // Load identity
  const certPem = fs.readFileSync(certPath).toString();
  const keyFiles = fs.readdirSync(keyPath);
  const privateKey = fs.readFileSync(path.join(keyPath, keyFiles[0]));

  gateway = connect({
    client,
    identity: { mspId, credentials: Buffer.from(certPem) },
    signer: signers.newPrivateKeySigner(
      require('node:crypto').createPrivateKey(privateKey)
    ),
    hash: hash.sha256,
  });

  const network = gateway.getNetwork(channelName);
  contract = network.getContract(chaincodeName);
  return contract;
}

async function _submit(fn, ...args) {
  const c = await _getContract();
  const result = await c.submitTransaction(fn, ...args.map((a) => JSON.stringify(a)));
  return JSON.parse(result.toString());
}

async function _evaluate(fn, ...args) {
  const c = await _getContract();
  const result = await c.evaluateTransaction(fn, ...args.map((a) => JSON.stringify(a)));
  return JSON.parse(result.toString());
}

// ── Employee ──────────────────────────────────────────────────────────────────

async function registerEmployee(data) {
  return _submit('RegisterEmployee', data);
}

async function getEmployee(employeeId) {
  return _evaluate('GetEmployee', employeeId);
}

async function queryAllEmployees(employerId) {
  return _evaluate('QueryAllEmployees', employerId || '');
}

// ── Experience ────────────────────────────────────────────────────────────────

async function issueExperience(data) {
  return _submit('IssueExperience', data);
}

async function getExperience(certId) {
  return _evaluate('GetExperience', certId);
}

async function verifyExperience(certId) {
  return _evaluate('VerifyExperience', certId);
}

async function revokeExperience(certId, reason, revokerId) {
  return _submit('RevokeExperience', certId, reason, revokerId);
}

async function queryExperienceByEmployee(employeeId) {
  return _evaluate('QueryExperienceByEmployee', employeeId);
}

async function queryExperienceByEmployer(employerId) {
  return _evaluate('QueryExperienceByEmployer', employerId);
}

// ── Audit ─────────────────────────────────────────────────────────────────────

async function logAudit(action, actorId, metadata) {
  return _submit('LogAudit', action, actorId, metadata);
}

async function queryAuditLogs(filters = {}) {
  return _evaluate('QueryAuditLogs', filters);
}

// ── DID ───────────────────────────────────────────────────────────────────────

async function storeDID(did, document) {
  return _submit('StoreDID', did, document);
}

async function resolveDID(did) {
  return _evaluate('ResolveDID', did);
}

// ── ZK ────────────────────────────────────────────────────────────────────────

async function storeZKProof(proofId, proofData) {
  return _submit('StoreZKProof', proofId, proofData);
}

async function getZKProof(proofId) {
  return _evaluate('GetZKProof', proofId);
}

module.exports = {
  registerEmployee,
  getEmployee,
  queryAllEmployees,
  issueExperience,
  getExperience,
  verifyExperience,
  revokeExperience,
  queryExperienceByEmployee,
  queryExperienceByEmployer,
  logAudit,
  queryAuditLogs,
  storeDID,
  resolveDID,
  storeZKProof,
  getZKProof,
};
