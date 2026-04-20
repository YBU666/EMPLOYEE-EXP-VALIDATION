/**
 * Decentralized Identity (DID) service.
 * Generates W3C-compatible DIDs using the 'empl' method.
 * DID format: did:empl:{sha256(seed)}
 */
const crypto = require('crypto');

/**
 * Generates a DID from a deterministic seed (e.g., userId + timestamp).
 * @param {string} seed - Unique seed value
 * @returns {string} DID string
 */
function generateDID(seed) {
  const hash = crypto.createHash('sha256').update(seed).digest('hex');
  return `did:empl:${hash}`;
}

/**
 * Creates a W3C DID Document.
 * @param {string} did
 * @param {Object} subject - Subject metadata (name, role, etc.)
 * @returns {Object} DID Document
 */
function createDIDDocument(did, subject = {}) {
  const now = new Date().toISOString();
  return {
    '@context': [
      'https://www.w3.org/ns/did/v1',
      'https://w3id.org/security/suites/ed25519-2020/v1',
    ],
    id: did,
    created: now,
    updated: now,
    verificationMethod: [
      {
        id: `${did}#keys-1`,
        type: 'Ed25519VerificationKey2020',
        controller: did,
        publicKeyMultibase: `z${crypto.createHash('sha256').update(did + 'pubkey').digest('hex')}`,
      },
    ],
    authentication: [`${did}#keys-1`],
    assertionMethod: [`${did}#keys-1`],
    subject: {
      name: subject.name,
      role: subject.role,
      organization: subject.organization,
    },
  };
}

/**
 * Creates a W3C Verifiable Credential for experience.
 * @param {Object} params
 */
function createVerifiableCredential({ issuerDID, subjectDID, credentialData }) {
  const id = `urn:uuid:${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  const vc = {
    '@context': [
      'https://www.w3.org/2018/credentials/v1',
      'https://w3id.org/employment/v1',
    ],
    id,
    type: ['VerifiableCredential', 'EmploymentExperienceCredential'],
    issuer: issuerDID,
    issuanceDate: now,
    credentialSubject: {
      id: subjectDID,
      ...credentialData,
    },
  };

  // Credential hash (acts as proof — full cryptographic proof requires actual keys)
  const credentialHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(vc))
    .digest('hex');

  return { vc, credentialHash };
}

/**
 * Verifies a credential hash matches its document.
 */
function verifyCredentialHash(vcDocument, expectedHash) {
  const computed = crypto
    .createHash('sha256')
    .update(JSON.stringify(vcDocument))
    .digest('hex');
  return computed === expectedHash;
}

module.exports = { generateDID, createDIDDocument, createVerifiableCredential, verifyCredentialHash };
