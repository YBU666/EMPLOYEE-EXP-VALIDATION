/**
 * Biometric hash service.
 * Accepts biometric data, hashes it with SHA-256 + a per-user salt.
 * Raw biometric data is NEVER stored.
 */
const crypto = require('crypto');

/**
 * Hashes biometric data combined with a user-specific salt.
 * @param {string} biometricData - Raw biometric string (fingerprint bytes, face encoding, etc.)
 * @param {string} userSalt - Per-user unique salt (e.g., userId)
 * @returns {{ hash: string, salt: string }}
 */
function hashBiometric(biometricData, userSalt) {
  if (!biometricData || !userSalt) {
    throw new Error('biometricData and userSalt are required');
  }
  const salt = crypto.createHash('sha256').update(userSalt + Date.now()).digest('hex').slice(0, 32);
  const hash = crypto
    .createHash('sha256')
    .update(biometricData + salt)
    .digest('hex');
  return { hash, salt };
}

/**
 * Verifies a biometric input against a stored hash + salt.
 */
function verifyBiometric(biometricData, storedHash, salt) {
  const computed = crypto
    .createHash('sha256')
    .update(biometricData + salt)
    .digest('hex');
  return computed === storedHash;
}

/**
 * Generates a deterministic biometric template hash from structured data.
 * Used when actual biometric device input isn't available (simulation mode).
 */
function simulateBiometricHash(userId) {
  return crypto.createHash('sha256').update(`simulated-biometric:${userId}`).digest('hex');
}

module.exports = { hashBiometric, verifyBiometric, simulateBiometricHash };
