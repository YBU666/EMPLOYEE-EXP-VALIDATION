import React, { useEffect, useState, useCallback } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import { auditAPI, employeeAPI, explorerAPI } from '../services/api';
import Alert from '../components/Alert';
import LoadingSpinner from '../components/LoadingSpinner';

// ── Shared helpers ────────────────────────────────────────────────────────────
function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
function short(s, n = 12) {
  if (!s) return '—';
  return s.length > n ? s.slice(0, n) + '...' : s;
}

// ── Stat card ─────────────────────────────────────────────────────────────────
function StatCard({ label, value, sub, color = 'text-blue-600', icon }) {
  return (
    <div className="card flex items-start gap-4">
      <div className={`text-3xl`}>{icon}</div>
      <div>
        <p className={`text-2xl font-bold ${color}`}>{value}</p>
        <p className="text-sm font-medium text-gray-700">{label}</p>
        {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

// ── Admin Overview (Hyperledger Explorer style) ────────────────────────────────
function AdminOverview() {
  const [stats, setStats] = useState(null);
  const [info, setInfo]   = useState(null);
  const [blocks, setBlocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([
      explorerAPI.stats(),
      explorerAPI.info(),
      explorerAPI.blocks({ limit: 5 }),
    ]).then(([s, i, b]) => {
      setStats(s.data);
      setInfo(i.data);
      setBlocks(b.data.blocks);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Blockchain Network Dashboard</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Channel: <span className="font-mono text-blue-600">{stats?.channel}</span> &nbsp;·&nbsp;
            Hyperledger Fabric (in-memory mode)
          </p>
        </div>
        <span className="flex items-center gap-1.5 text-xs bg-green-100 text-green-700 px-3 py-1.5 rounded-full font-medium">
          <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse inline-block"></span>
          Network Running
        </span>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon="🧱" label="Blocks"        value={stats?.blockCount}    color="text-blue-600"   sub="on-chain" />
        <StatCard icon="🔁" label="Transactions"  value={stats?.txCount}       color="text-indigo-600" sub="committed" />
        <StatCard icon="👥" label="Employees"      value={stats?.employeeCount} color="text-green-600"  sub="registered" />
        <StatCard icon="🪪" label="Certificates"   value={stats?.certCount}     color="text-purple-600" sub="issued" />
      </div>

      {/* Network topology */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Peers */}
        <div className="card">
          <h2 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <span className="text-blue-500">⬡</span> Peers
          </h2>
          {info?.peers.map((p) => (
            <div key={p.name} className="flex items-center justify-between py-2 border-b last:border-0">
              <div>
                <p className="text-sm font-mono font-medium text-gray-800">{p.name}</p>
                <p className="text-xs text-gray-400">MSP: {p.mspId} · Height: {p.ledgerHeight}</p>
              </div>
              <span className="badge-active">{p.status}</span>
            </div>
          ))}
        </div>

        {/* Orderers + Chaincode */}
        <div className="card space-y-4">
          <div>
            <h2 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
              <span className="text-orange-500">⬡</span> Orderers
            </h2>
            {info?.orderers.map((o) => (
              <div key={o.name} className="flex items-center justify-between py-2 border-b last:border-0">
                <p className="text-sm font-mono text-gray-800">{o.name}</p>
                <span className="badge-active">{o.status}</span>
              </div>
            ))}
          </div>
          <div>
            <h2 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
              <span className="text-purple-500">⬡</span> Chaincodes
            </h2>
            {info?.chaincodes.map((c) => (
              <div key={c.name} className="flex items-center justify-between py-2 border-b last:border-0">
                <div>
                  <p className="text-sm font-mono font-medium text-gray-800">{c.name} v{c.version}</p>
                  <p className="text-xs text-gray-400">channel: {c.channel}</p>
                </div>
                <span className="badge-active">active</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Execute → Order → Validate flow */}
      <div className="card">
        <h2 className="font-semibold text-gray-800 mb-4">Transaction Lifecycle (Execute → Order → Validate)</h2>
        <div className="flex items-center gap-2 flex-wrap">
          {[
            { step: '1', label: 'Client', sub: 'Sends proposal', color: 'bg-blue-100 text-blue-800 border-blue-200' },
            { arrow: true },
            { step: '2', label: 'Endorsing Peers', sub: 'Simulate & sign', color: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
            { arrow: true },
            { step: '3', label: 'Ordering Service', sub: 'Order into block', color: 'bg-orange-100 text-orange-800 border-orange-200' },
            { arrow: true },
            { step: '4', label: 'Committing Peers', sub: 'Validate & commit', color: 'bg-green-100 text-green-800 border-green-200' },
            { arrow: true },
            { step: '5', label: 'Ledger', sub: 'Block appended', color: 'bg-purple-100 text-purple-800 border-purple-200' },
          ].map((item, i) =>
            item.arrow ? (
              <span key={i} className="text-gray-400 text-xl font-bold">→</span>
            ) : (
              <div key={i} className={`flex-1 min-w-[100px] text-center px-3 py-2 rounded-lg border ${item.color}`}>
                <p className="text-xs font-bold">{item.step}. {item.label}</p>
                <p className="text-xs opacity-70">{item.sub}</p>
              </div>
            )
          )}
        </div>
      </div>

      {/* Recent blocks */}
      <div className="card overflow-hidden p-0">
        <div className="px-4 py-3 border-b bg-gray-50 flex items-center justify-between">
          <h2 className="font-semibold text-gray-700">Recent Blocks</h2>
          <button onClick={() => navigate('/admin/explorer')} className="text-xs text-blue-600 hover:underline">
            View all →
          </button>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              {['Block #', 'Block Hash', 'Transactions', 'Timestamp'].map((h) => (
                <th key={h} className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {blocks.map((b) => (
              <tr key={b.blockNumber} className="hover:bg-gray-50 cursor-pointer"
                onClick={() => navigate(`/admin/explorer?block=${b.blockNumber}`)}>
                <td className="px-4 py-2 font-mono font-bold text-blue-600">#{b.blockNumber}</td>
                <td className="px-4 py-2 font-mono text-xs text-gray-600">{short(b.blockHash, 20)}</td>
                <td className="px-4 py-2 text-center">{b.txCount}</td>
                <td className="px-4 py-2 text-gray-500 text-xs">{fmtDate(b.timestamp)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Tx type breakdown */}
      {stats?.actionCounts && Object.keys(stats.actionCounts).length > 0 && (
        <div className="card">
          <h2 className="font-semibold text-gray-800 mb-3">Transaction Breakdown by Chaincode Function</h2>
          <div className="space-y-2">
            {Object.entries(stats.actionCounts).map(([fn, count]) => {
              const pct = Math.round((count / stats.txCount) * 100);
              return (
                <div key={fn}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-mono text-gray-700">{fn}</span>
                    <span className="text-gray-500">{count} tx ({pct}%)</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div className="bg-blue-500 h-2 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Chain Explorer ─────────────────────────────────────────────────────────────
function ChainExplorer() {
  const [blocks, setBlocks]     = useState([]);
  const [total, setTotal]       = useState(0);
  const [selected, setSelected] = useState(null);  // selected block
  const [selectedTx, setSelectedTx] = useState(null);
  const [loading, setLoading]   = useState(true);
  const [page, setPage]         = useState(0);
  const PER_PAGE = 10;

  const load = useCallback((p = 0) => {
    setLoading(true);
    explorerAPI.blocks({ limit: PER_PAGE, offset: p * PER_PAGE })
      .then(({ data }) => { setBlocks(data.blocks); setTotal(data.total); })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(page); }, [page, load]);

  const loadTx = async (txId) => {
    try {
      const { data } = await explorerAPI.transaction(txId);
      setSelectedTx(data);
    } catch {
      setSelectedTx(null);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Chain Explorer</h1>
      <p className="text-sm text-gray-500">Browse every block and transaction committed to the ledger.</p>

      <div className="grid md:grid-cols-5 gap-4">
        {/* Block list */}
        <div className="md:col-span-2 card overflow-hidden p-0">
          <div className="px-4 py-3 bg-gray-50 border-b font-semibold text-sm text-gray-700">
            Blocks ({total})
          </div>
          {loading ? <LoadingSpinner /> : (
            <div className="divide-y max-h-[600px] overflow-auto">
              {blocks.map((b) => (
                <div
                  key={b.blockNumber}
                  onClick={() => { setSelected(b); setSelectedTx(null); }}
                  className={`px-4 py-3 cursor-pointer hover:bg-blue-50 transition-colors ${selected?.blockNumber === b.blockNumber ? 'bg-blue-50 border-l-4 border-l-blue-500' : ''}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-blue-700">Block #{b.blockNumber}</span>
                    <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{b.txCount} tx</span>
                  </div>
                  <p className="text-xs font-mono text-gray-400 mt-0.5">{short(b.blockHash, 24)}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{fmtDate(b.timestamp)}</p>
                </div>
              ))}
            </div>
          )}
          {/* Pagination */}
          <div className="px-4 py-2 border-t flex gap-2 justify-end bg-gray-50">
            <button className="btn-secondary text-xs px-2 py-1" disabled={page === 0} onClick={() => setPage(p => p - 1)}>← Prev</button>
            <span className="text-xs text-gray-500 self-center">Page {page + 1}</span>
            <button className="btn-secondary text-xs px-2 py-1" disabled={(page + 1) * PER_PAGE >= total} onClick={() => setPage(p => p + 1)}>Next →</button>
          </div>
        </div>

        {/* Block detail */}
        <div className="md:col-span-3 space-y-4">
          {!selected ? (
            <div className="card text-center py-16 text-gray-400">
              <p className="text-4xl mb-2">🧱</p>
              <p>Click a block to inspect it</p>
            </div>
          ) : (
            <>
              <div className="card">
                <h2 className="font-bold text-gray-900 mb-3">Block #{selected.blockNumber}</h2>
                <div className="space-y-2 text-sm">
                  <Row2 label="Block Hash"     value={selected.blockHash}    mono />
                  <Row2 label="Previous Hash"  value={selected.previousHash} mono />
                  <Row2 label="Data Hash"      value={selected.dataHash}     mono />
                  <Row2 label="Channel"        value={selected.channel} />
                  <Row2 label="Timestamp"      value={fmtDate(selected.timestamp)} />
                  <Row2 label="Transactions"   value={selected.txCount} />
                </div>
              </div>

              {/* Transactions in block */}
              {selected.transactions?.length > 0 && (
                <div className="card overflow-hidden p-0">
                  <div className="px-4 py-3 bg-gray-50 border-b text-sm font-semibold text-gray-700">
                    Transactions in Block #{selected.blockNumber}
                  </div>
                  <div className="divide-y">
                    {selected.transactions.map((tx) => (
                      <div
                        key={tx.txId}
                        onClick={() => loadTx(tx.txId)}
                        className="px-4 py-3 cursor-pointer hover:bg-indigo-50 transition-colors"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-mono text-xs text-indigo-600 break-all">{tx.txId}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full ml-2 shrink-0 ${tx.status === 'VALID' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                            {tx.status}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500">
                          <span className="font-mono bg-gray-100 px-1 rounded">{tx.fn}</span>
                          &nbsp;·&nbsp;{tx.chaincode} &nbsp;·&nbsp; {fmtDate(tx.timestamp)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Transaction detail */}
              {selectedTx && (
                <div className="card">
                  <h3 className="font-bold text-gray-900 mb-3">Transaction Detail</h3>
                  <div className="space-y-2 text-sm">
                    <Row2 label="Tx ID"       value={selectedTx.txId}       mono />
                    <Row2 label="Function"    value={selectedTx.fn} />
                    <Row2 label="Chaincode"   value={selectedTx.chaincode} />
                    <Row2 label="Channel"     value={selectedTx.channel} />
                    <Row2 label="Endorsers"   value={selectedTx.endorsers?.join(', ')} />
                    <Row2 label="Orderer"     value={selectedTx.orderer} />
                    <Row2 label="Creator MSP" value={selectedTx.creator?.mspId} />
                    <Row2 label="Status"      value={selectedTx.status} />
                    <Row2 label="Block #"     value={selectedTx.blockNumber} />
                    <Row2 label="Timestamp"   value={fmtDate(selectedTx.timestamp)} />
                  </div>
                  {selectedTx.args?.length > 0 && (
                    <div className="mt-3">
                      <p className="text-xs font-medium text-gray-500 mb-1">Arguments</p>
                      <div className="bg-gray-50 rounded p-2 font-mono text-xs break-all text-gray-700">
                        {selectedTx.args.map((a, i) => <p key={i}>[{i}] {a}</p>)}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Audit Logs ────────────────────────────────────────────────────────────────
function AuditLogs() {
  const [logs, setLogs]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ action: '', actorId: '' });
  const [error, setError]   = useState('');

  const load = (params = {}) => {
    setLoading(true);
    setError('');
    auditAPI.query({ ...filters, ...params, limit: 200 })
      .then(({ data }) => setLogs(data.logs))
      .catch(() => setError('Failed to load audit logs'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Audit Logs</h1>

      <div className="card flex gap-3 flex-wrap">
        <input className="input w-48" placeholder="Filter by action" value={filters.action}
          onChange={(e) => setFilters((f) => ({ ...f, action: e.target.value }))} />
        <input className="input w-64" placeholder="Filter by actor UUID" value={filters.actorId}
          onChange={(e) => setFilters((f) => ({ ...f, actorId: e.target.value }))} />
        <button className="btn-primary" onClick={() => load()}>Filter</button>
        <button className="btn-secondary" onClick={() => { setFilters({ action: '', actorId: '' }); load({ action: '', actorId: '' }); }}>Clear</button>
      </div>

      {error && <Alert type="error" message={error} />}

      {loading ? <LoadingSpinner /> : (
        <div className="card overflow-hidden p-0">
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  {['Timestamp', 'Action', 'Actor ID', 'Metadata'].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {logs.length === 0 ? (
                  <tr><td colSpan={4} className="text-center py-8 text-gray-400">No logs found</td></tr>
                ) : logs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50">
                    <td className="px-4 py-2 text-gray-500 whitespace-nowrap text-xs">{fmtDate(log.timestamp)}</td>
                    <td className="px-4 py-2">
                      <span className="badge-active text-xs">{log.action}</span>
                    </td>
                    <td className="px-4 py-2 font-mono text-xs text-gray-600">{short(log.actorId, 16)}</td>
                    <td className="px-4 py-2 text-xs text-gray-500 max-w-xs truncate">{JSON.stringify(log.metadata)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ── All Employees ─────────────────────────────────────────────────────────────
function AllEmployees() {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    employeeAPI.list().then(({ data }) => setEmployees(data.employees)).finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">All Employees</h1>
      {employees.length === 0 ? (
        <div className="card text-center py-8 text-gray-400">No employees registered</div>
      ) : (
        <div className="space-y-3">
          {employees.map((emp) => (
            <div key={emp.id} className="card">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold">{emp.name}</p>
                  <p className="text-sm text-gray-500">{emp.email} · {emp.department || 'No dept'}</p>
                  <p className="text-xs font-mono text-blue-600 mt-1 break-all">{emp.did}</p>
                  <p className="text-xs text-gray-400 mt-0.5">Ledger ID: <span className="font-mono">{emp.id}</span></p>
                </div>
                <span className={emp.status === 'active' ? 'badge-active' : 'badge-revoked'}>{emp.status}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function Row2({ label, value, mono }) {
  return (
    <div className="flex gap-2 items-start">
      <span className="w-32 shrink-0 text-gray-500 text-xs mt-0.5">{label}</span>
      <span className={`break-all ${mono ? 'font-mono text-xs text-gray-800' : 'text-gray-800 text-sm'}`}>{value ?? '—'}</span>
    </div>
  );
}

// ── Layout ────────────────────────────────────────────────────────────────────
export default function AdminDashboard() {
  return (
    <Routes>
      <Route index        element={<AdminOverview />} />
      <Route path="audit"     element={<AuditLogs />} />
      <Route path="explorer"  element={<ChainExplorer />} />
      <Route path="employees" element={<AllEmployees />} />
    </Routes>
  );
}
