import React, { useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import { experienceAPI, zkAPI } from '../services/api';
import Alert from '../components/Alert';

// ── Certificate Verification ──────────────────────────────────────────────────
function VerifyCertificate() {
  const [certId, setCertId] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleVerify = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const { data } = await experienceAPI.verify(certId.trim());
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Verify Experience Certificate</h1>
        <p className="text-gray-500 mt-1">Check the authenticity and revocation status of a certificate on-chain.</p>
      </div>

      <div className="card max-w-lg">
        <form onSubmit={handleVerify} className="space-y-4">
          <div>
            <label className="label">Certificate ID</label>
            <input
              className="input"
              value={certId}
              onChange={(e) => setCertId(e.target.value)}
              placeholder="Enter certificate UUID"
              required
            />
          </div>
          <button className="btn-primary" disabled={loading}>
            {loading ? 'Verifying on chain...' : 'Verify Certificate'}
          </button>
        </form>

        {error && <Alert type="error" message={error} />}
      </div>

      {result && (
        <div className={`card max-w-lg border-l-4 ${result.valid ? 'border-l-green-500' : 'border-l-red-500'}`}>
          <div className="flex items-center gap-3 mb-4">
            <span className="text-3xl">{result.valid ? '✅' : '❌'}</span>
            <div>
              <h2 className={`text-lg font-bold ${result.valid ? 'text-green-700' : 'text-red-700'}`}>
                {result.valid ? 'Certificate Valid' : 'Certificate Invalid'}
              </h2>
              {!result.valid && <p className="text-sm text-red-600">{result.reason}</p>}
            </div>
          </div>

          {result.certificate && (
            <div className="space-y-2 text-sm border-t pt-4">
              <Row label="Job Title" value={result.certificate.jobTitle} />
              <Row label="Department" value={result.certificate.department} />
              <Row label="Start Date" value={fmtDate(result.certificate.startDate)} />
              <Row label="End Date" value={result.certificate.endDate ? fmtDate(result.certificate.endDate) : 'Present'} />
              <Row label="Status" value={result.certificate.status} />
              <Row label="Hash Integrity" value={result.hashValid === true ? '✓ Valid' : result.hashValid === false ? '✗ Mismatch' : 'N/A'} />
              {result.certificate.skills?.length > 0 && (
                <Row label="Skills" value={result.certificate.skills.join(', ')} />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── ZK Proof Verification ─────────────────────────────────────────────────────
function VerifyZK() {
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
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Verify Zero-Knowledge Proof</h1>
        <p className="text-gray-500 mt-1">
          Verify that an employee meets experience requirements — no private data revealed.
        </p>
      </div>

      <div className="card bg-blue-50 border-blue-200">
        <h3 className="font-semibold text-blue-900 mb-1">What is a ZK proof?</h3>
        <p className="text-sm text-blue-700">
          A Zero-Knowledge proof lets an employee prove they have at least N years of experience
          without revealing their actual years, employer identity, or any private information.
          You learn only: "this claim is true or false."
        </p>
      </div>

      <div className="card max-w-lg">
        <form onSubmit={handleVerify} className="space-y-4">
          <div>
            <label className="label">Proof ID</label>
            <input
              className="input"
              value={proofId}
              onChange={(e) => setProofId(e.target.value)}
              placeholder="Enter ZK proof UUID"
              required
            />
          </div>
          <button className="btn-primary" disabled={loading}>
            {loading ? 'Verifying proof...' : 'Verify ZK Proof'}
          </button>
        </form>

        {error && <Alert type="error" message={error} />}
      </div>

      {result && (
        <div className={`card max-w-lg border-l-4 ${result.valid ? 'border-l-green-500' : 'border-l-red-500'}`}>
          <div className="flex items-center gap-3 mb-4">
            <span className="text-3xl">{result.valid ? '🔐' : '🚫'}</span>
            <div>
              <h2 className={`text-lg font-bold ${result.valid ? 'text-green-700' : 'text-red-700'}`}>
                Proof {result.valid ? 'VALID' : 'INVALID'}
              </h2>
              <p className="text-sm text-gray-600">
                {result.valid
                  ? `Employee has proven at least ${result.meta?.minYears} year(s) of experience`
                  : 'The proof could not be verified'}
              </p>
            </div>
          </div>
          <div className="text-xs text-gray-500 space-y-1 border-t pt-3">
            <p>Proof ID: <span className="font-mono">{result.proofId}</span></p>
            <p>Mode: {result.mode} (groth16)</p>
            <p>Verified: {result.verifiedAt}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex gap-2">
      <span className="w-28 text-gray-500 shrink-0">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function fmtDate(d) {
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function VerificationPage() {
  return (
    <Routes>
      <Route index element={<VerifyCertificate />} />
      <Route path="zk" element={<VerifyZK />} />
    </Routes>
  );
}
