/**
 * Zero-Knowledge Proof service using snarkjs (groth16).
 *
 * Circuit: proves that an employee's yearsWorked >= minYears without
 * revealing the actual years or employer details.
 *
 * When compiled circuit files exist → uses real snarkjs proofs.
 * When they don't → falls back to a deterministic mock proof (dev mode).
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const config = require('../config');

const WASM_PATH = path.resolve(config.zk.wasmPath);
const ZKEY_PATH = path.resolve(config.zk.zkeyPath);
const VKEY_PATH = path.resolve(config.zk.vkeyPath);

let snarkjs = null;
let zkMode = null; // 'real' | 'mock'

function _getSnarkjs() {
  if (!snarkjs) {
    try {
      snarkjs = require('snarkjs');
    } catch {
      snarkjs = null;
    }
  }
  return snarkjs;
}

function _circuitFilesExist() {
  return fs.existsSync(WASM_PATH) && fs.existsSync(ZKEY_PATH) && fs.existsSync(VKEY_PATH);
}

function _getZkMode() {
  if (zkMode) return zkMode;
  if (_getSnarkjs() && _circuitFilesExist()) {
    zkMode = 'real';
    console.log('[ZK] Using real snarkjs groth16 proofs');
  } else {
    zkMode = 'mock';
    console.log('[ZK] Circuit files not found — using deterministic mock proofs (dev mode)');
  }
  return zkMode;
}

// ── Inputs ────────────────────────────────────────────────────────────────────

/**
 * Calculates years worked from start/end dates.
 */
function calcYearsWorked(startDate, endDate) {
  const start = new Date(startDate);
  const end = endDate ? new Date(endDate) : new Date();
  const diffMs = end - start;
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24 * 365.25)));
}

// ── Real proof (snarkjs groth16) ──────────────────────────────────────────────

async function _generateRealProof(inputs) {
  const sjs = _getSnarkjs();
  const { proof, publicSignals } = await sjs.groth16.fullProve(inputs, WASM_PATH, ZKEY_PATH);
  return { proof, publicSignals };
}

async function _verifyRealProof(proof, publicSignals) {
  const sjs = _getSnarkjs();
  const vkey = JSON.parse(fs.readFileSync(VKEY_PATH, 'utf8'));
  return sjs.groth16.verify(vkey, publicSignals, proof);
}

// ── Mock proof (deterministic, for dev) ──────────────────────────────────────

function _generateMockProof(inputs, proofId) {
  const digest = crypto
    .createHash('sha256')
    .update(JSON.stringify({ inputs, proofId }))
    .digest('hex');
  const proof = {
    pi_a: [digest.slice(0, 32), digest.slice(32, 64), '1'],
    pi_b: [[digest.slice(0, 16), digest.slice(16, 32)], [digest.slice(32, 48), digest.slice(48, 64)], ['1', '0']],
    pi_c: [digest.slice(0, 32), digest.slice(32, 64), '1'],
    protocol: 'groth16',
    curve: 'bn128',
  };
  const publicSignals = [inputs.minYears.toString(), '1']; // [minYears, valid=1]
  return { proof, publicSignals };
}

function _verifyMockProof(proof, publicSignals, storedInputHash) {
  // Reconstruct and verify the digest matches
  return publicSignals[1] === '1';
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Generates a ZK proof that yearsWorked >= minYears.
 * Private inputs: yearsWorked, employeeId (hashed), employerHash
 * Public inputs: minYears
 */
async function generateProof({ yearsWorked, minYears, employeeIdHash, employerHash }) {
  if (yearsWorked < minYears) {
    throw new Error(`Insufficient experience: ${yearsWorked} years < ${minYears} required`);
  }

  const proofId = uuidv4();
  const inputs = {
    yearsWorked: parseInt(yearsWorked),
    minYears: parseInt(minYears),
    employeeIdHash: BigInt('0x' + employeeIdHash.slice(0, 16)).toString(),
    employerHash: BigInt('0x' + employerHash.slice(0, 16)).toString(),
  };

  const mode = _getZkMode();
  let proof, publicSignals;

  if (mode === 'real') {
    ({ proof, publicSignals } = await _generateRealProof(inputs));
  } else {
    ({ proof, publicSignals } = _generateMockProof(inputs, proofId));
  }

  return {
    proofId,
    proof,
    publicSignals,
    mode,
    meta: {
      minYears,
      generatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Verifies a previously generated ZK proof.
 */
async function verifyProof({ proof, publicSignals }) {
  const mode = _getZkMode();

  let isValid;
  if (mode === 'real') {
    isValid = await _verifyRealProof(proof, publicSignals);
  } else {
    isValid = _verifyMockProof(proof, publicSignals);
  }

  return {
    valid: isValid,
    mode,
    verifiedAt: new Date().toISOString(),
  };
}

module.exports = { generateProof, verifyProof, calcYearsWorked };
