/**
 * ZK Circuit Setup Script
 *
 * Compiles the experience.circom circuit and generates proving/verification keys.
 * Requires: circom CLI + snarkjs npm package.
 *
 * Usage: node scripts/setupZk.js
 */
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const snarkjs = require('snarkjs');

const CIRCUITS_DIR = path.resolve(__dirname, '../circuits');
const COMPILED_DIR = path.resolve(CIRCUITS_DIR, 'compiled');
const CIRCOM_FILE = path.join(CIRCUITS_DIR, 'experience.circom');
const PTAU_FILE = path.join(COMPILED_DIR, 'pot12_final.ptau');

async function main() {
  fs.mkdirSync(COMPILED_DIR, { recursive: true });

  console.log('Step 1: Compile circuit with circom...');
  try {
    execSync(
      `circom "${CIRCOM_FILE}" --r1cs --wasm --sym -o "${COMPILED_DIR}"`,
      { stdio: 'inherit' }
    );
  } catch {
    console.error('circom not found. Install: npm i -g circom or https://docs.circom.io/getting-started/installation/');
    process.exit(1);
  }

  const r1csPath = path.join(COMPILED_DIR, 'experience.r1cs');
  const wasmPath = path.join(COMPILED_DIR, 'experience_js', 'experience.wasm');

  if (!fs.existsSync(PTAU_FILE)) {
    console.log('Step 2: Download powers of tau (Hermez phase 1, pot12)...');
    execSync(
      `curl -L https://hermez.s3-eu-west-1.amazonaws.com/powersOfTau28_hez_final_12.ptau -o "${PTAU_FILE}"`,
      { stdio: 'inherit' }
    );
  } else {
    console.log('Step 2: Powers of tau already exists, skipping download.');
  }

  const zkey0 = path.join(COMPILED_DIR, 'experience_0.zkey');
  const zkeyFinal = path.join(COMPILED_DIR, 'experience_final.zkey');
  const vkeyPath = path.join(COMPILED_DIR, 'verification_key.json');

  console.log('Step 3: Generate zkey (phase 2 setup)...');
  await snarkjs.zKey.newZKey(r1csPath, PTAU_FILE, zkey0);

  console.log('Step 4: Contribute to phase 2 ceremony (beacon)...');
  await snarkjs.zKey.beacon(
    zkey0,
    zkeyFinal,
    'EMPL Final Beacon',
    '0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f',
    10
  );

  console.log('Step 5: Export verification key...');
  const vkey = await snarkjs.zKey.exportVerificationKey(zkeyFinal);
  fs.writeFileSync(vkeyPath, JSON.stringify(vkey, null, 2));

  // Copy wasm to expected location
  const wasmDest = path.join(COMPILED_DIR, 'experience.wasm');
  if (fs.existsSync(wasmPath)) {
    fs.copyFileSync(wasmPath, wasmDest);
  }

  console.log('\n✓ ZK circuit setup complete!');
  console.log(`  WASM  : ${wasmDest}`);
  console.log(`  ZKEY  : ${zkeyFinal}`);
  console.log(`  VKEY  : ${vkeyPath}`);
  console.log('\nUpdate .env with these paths to enable real ZK proofs.');
}

main().catch((err) => {
  console.error('Setup failed:', err);
  process.exit(1);
});
