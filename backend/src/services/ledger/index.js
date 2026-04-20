/**
 * Ledger adapter factory.
 * Reads LEDGER_MODE env var and returns the appropriate adapter.
 * Both adapters expose an identical async API.
 */
const config = require('../../config');

let _adapter = null;

function getAdapter() {
  if (_adapter) return _adapter;

  if (config.ledgerMode === 'fabric') {
    console.log('[Ledger] Using Hyperledger Fabric adapter');
    _adapter = require('./fabricAdapter');
  } else {
    console.log('[Ledger] Using in-memory adapter');
    _adapter = require('./memoryAdapter');
  }
  return _adapter;
}

module.exports = { getAdapter };
