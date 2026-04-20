import React, { useEffect, useState } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { experienceAPI, zkAPI, identityAPI } from '../services/api';
import CertificateCard from '../components/CertificateCard';
import Alert from '../components/Alert';
import LoadingSpinner from '../components/LoadingSpinner';

// ── Sub-page: My Certificates ─────────────────────────────────────────────────
function MyCertificates() {
  const { user } = useAuth();
  const [certs, setCerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);
  const [proofModal, setProofModal] = useState(null);
  const [minYears, setMinYears] = useState(1);
  const [generatingProof, setGeneratingProof] = useState(false);
  const [lastProof, setLastProof] = useState(null);

  useEffect(() => {
    experienceAPI.getByEmployee(user.id)
      .then(({ data }) => setCerts(data.certificates))
      .catch(() => setAlert({ type: 'error', msg: 'Failed to load certificates' }))
      .finally(() => setLoading(false));
  }, [user.id]);

  const handleVerify = async (certId) => {
    try {
      const { data } = await experienceAPI.verify(certId);
      setAlert({
        type: data.valid ? 'success' : 'error',
        msg: data.valid
          ? `Certificate is VALID. Hash integrity: ${data.hashValid ? 'OK' : 'MISMATCH'}`
          : `Certificate is INVALID: ${data.reason}`,
      });
    } catch {
      setAlert({ type: 'error', msg: 'Verification request failed' });
    }
  };

  const handleGenerateProof = async () => {
    if (!proofModal) return;
    setGeneratingProof(true);
    try {
      const { data } = await zkAPI.generate({
        certId: proofModal.id,
        minYears: parseInt(minYears),
        employeeDID: user.did,
      });
      setLastProof(data);
      setAlert({ type: 'success', msg: `ZK proof generated! Proof ID: ${data.proofId}` });
      setProofModal(null);
    } catch (err) {
      setAlert({ type: 'error', msg: err.response?.data?.error || 'Proof generation failed' });
    } finally {
      setGeneratingProof(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">My Certificates</h1>
        <span className="text-sm text-gray-500">{certs.length} certificate{certs.length !== 1 ? 's' : ''}</span>
      </div>

      {alert && <Alert type={alert.type} message={alert.msg} onClose={() => setAlert(null)} />}

      {lastProof && (
        <div className="card bg-green-50 border-green-200">
          <h3 className="font-semibold text-green-900 mb-2">Last Generated Proof</h3>
          <p className="text-xs font-mono text-green-800 break-all">ID: {lastProof.proofId}</p>
          <p className="text-xs text-green-700 mt-1">Mode: {lastProof.mode} | Min years: {lastProof.meta?.minYears}</p>
        </div>
      )}

      {certs.length === 0 ? (
        <div className="card text-center py-12 text-gray-500">
          <p className="text-4xl mb-3">🪪</p>
          <p>No certificates yet. Your employer will issue them.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {certs.map((cert) => (
            <CertificateCard
              key={cert.id}
              cert={cert}
              onVerify={handleVerify}
              onGenerateProof={(c) => setProofModal(c)}
              role="employee"
            />
          ))}
        </div>
      )}

      {/* ZK Proof Modal */}
      {proofModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md">
            <h2 className="text-lg font-semibold mb-1">Generate ZK Proof</h2>
            <p className="text-sm text-gray-500 mb-4">
              Prove you worked at <strong>{proofModal.jobTitle}</strong> for at least N years — without revealing private details.
            </p>
            <label className="label">Minimum years to prove</label>
            <input
              type="number"
              className="input mb-4"
              value={minYears}
              min={0}
              max={50}
              onChange={(e) => setMinYears(e.target.value)}
            />
            <div className="flex gap-2 justify-end">
              <button className="btn-secondary" onClick={() => setProofModal(null)}>Cancel</button>
              <button className="btn-primary" onClick={handleGenerateProof} disabled={generatingProof}>
                {generatingProof ? 'Generating...' : 'Generate Proof'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Sub-page: ZK Proofs History ───────────────────────────────────────────────
function ZKProofs() {
  const [proofId, setProofId] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleVerify = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const { data } = await zkAPI.verify(proofId.trim());
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">ZK Proof Verification</h1>

      <div className="card">
        <h2 className="font-semibold mb-4">Verify a ZK Proof</h2>
        <form onSubmit={handleVerify} className="space-y-4">
          <div>
            <label className="label">Proof ID</label>
            <input
              className="input"
              value={proofId}
              onChange={(e) => setProofId(e.target.value)}
              placeholder="Enter proof UUID"
              required
            />
          </div>
          <button className="btn-primary" disabled={loading}>
            {loading ? 'Verifying...' : 'Verify Proof'}
          </button>
        </form>

        {error && <Alert type="error" message={error} />}

        {result && (
          <div className={`mt-4 p-4 rounded-lg ${result.valid ? 'bg-green-50' : 'bg-red-50'}`}>
            <p className={`font-semibold ${result.valid ? 'text-green-800' : 'text-red-800'}`}>
              {result.valid ? '✓ Proof is VALID' : '✗ Proof is INVALID'}
            </p>
            <p className="text-sm mt-1 text-gray-600">
              Mode: {result.mode} | Min years proven: {result.meta?.minYears}
            </p>
            <p className="text-xs text-gray-400 mt-1">Verified at: {result.verifiedAt}</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Sub-page: My Identity ─────────────────────────────────────────────────────
function MyIdentity() {
  const { user } = useAuth();
  const [didDoc, setDidDoc] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadDID = async () => {
    setLoading(true);
    try {
      const { data } = await identityAPI.resolve(user.did);
      setDidDoc(data.didDocument);
    } catch {
      setDidDoc(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">My Decentralized Identity</h1>

      <div className="card">
        <div className="space-y-3">
          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">DID</p>
            <p className="font-mono text-sm text-blue-700 break-all">{user.did}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Name</p>
            <p className="font-medium">{user.name}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Role</p>
            <p className="font-medium capitalize">{user.role}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Organization</p>
            <p className="font-medium">{user.organization || '—'}</p>
          </div>
        </div>

        <button className="btn-secondary mt-4" onClick={loadDID} disabled={loading}>
          {loading ? 'Loading...' : 'Resolve DID Document'}
        </button>

        {didDoc && (
          <pre className="mt-4 text-xs bg-gray-50 p-4 rounded-lg overflow-auto max-h-64 border">
            {JSON.stringify(didDoc, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
}

// ── Layout ────────────────────────────────────────────────────────────────────
export default function EmployeeDashboard() {
  return (
    <Routes>
      <Route index element={<MyCertificates />} />
      <Route path="zk" element={<ZKProofs />} />
      <Route path="identity" element={<MyIdentity />} />
    </Routes>
  );
}
