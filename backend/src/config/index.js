require('dotenv').config();

module.exports = {
  port: parseInt(process.env.PORT) || 3001,
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-CHANGE-in-production',
  jwtExpiry: process.env.JWT_EXPIRY || '24h',
  ledgerMode: process.env.LEDGER_MODE || 'memory',

  fabric: {
    channelName: process.env.FABRIC_CHANNEL || 'mychannel',
    chaincodeName: process.env.FABRIC_CHAINCODE || 'employeecc',
    mspId: process.env.FABRIC_MSP_ID || 'Org1MSP',
    peerEndpoint: process.env.FABRIC_PEER_ENDPOINT || 'localhost:7051',
    tlsCertPath: process.env.FABRIC_TLS_CERT_PATH || '',
    certPath: process.env.FABRIC_CERT_PATH || '',
    keyPath: process.env.FABRIC_KEY_PATH || '',
  },

  zk: {
    wasmPath: process.env.ZK_WASM_PATH || './circuits/compiled/experience.wasm',
    zkeyPath: process.env.ZK_ZKEY_PATH || './circuits/compiled/experience_final.zkey',
    vkeyPath: process.env.ZK_VKEY_PATH || './circuits/compiled/verification_key.json',
  },
};
