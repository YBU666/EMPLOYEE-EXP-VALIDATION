import React from 'react';

export default function CertificateCard({ cert, onRevoke, onVerify, onGenerateProof }) {
  const isActive = cert.status === 'active';
  const yearsWorked = calcYears(cert.startDate, cert.endDate);

  return (
    <div className={`card relative overflow-hidden border-l-4 ${isActive ? 'border-l-emerald-500' : 'border-l-red-500'}`}>
      {/* glow */}
      <div className={`absolute top-0 right-0 w-32 h-32 rounded-full blur-3xl opacity-10 pointer-events-none ${isActive ? 'bg-emerald-500' : 'bg-red-500'}`} />

      <div className="flex items-start justify-between relative">
        <div>
          <h3 className="font-bold text-gray-100 text-base">{cert.jobTitle}</h3>
          {cert.department && <p className="text-sm text-gray-500 mt-0.5">{cert.department}</p>}
        </div>
        <span className={isActive ? 'badge-active' : 'badge-revoked'}>{cert.status}</span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="bg-gray-800/60 rounded-lg p-2.5">
          <p className="text-xs text-gray-500 mb-0.5">Start Date</p>
          <p className="font-semibold text-gray-200">{fmtDate(cert.startDate)}</p>
        </div>
        <div className="bg-gray-800/60 rounded-lg p-2.5">
          <p className="text-xs text-gray-500 mb-0.5">End Date</p>
          <p className="font-semibold text-gray-200">{cert.endDate ? fmtDate(cert.endDate) : 'Present'}</p>
        </div>
        <div className="bg-gray-800/60 rounded-lg p-2.5">
          <p className="text-xs text-gray-500 mb-0.5">Duration</p>
          <p className="font-semibold text-violet-400">{yearsWorked}</p>
        </div>
        <div className="bg-gray-800/60 rounded-lg p-2.5">
          <p className="text-xs text-gray-500 mb-0.5">Issued</p>
          <p className="font-semibold text-gray-200">{fmtDate(cert.issuedAt)}</p>
        </div>
      </div>

      {cert.skills?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {cert.skills.map((s) => (
            <span key={s} className="text-xs bg-violet-600/15 text-violet-300 border border-violet-500/20 px-2 py-0.5 rounded-full">
              {s}
            </span>
          ))}
        </div>
      )}

      {/* Certificate ID */}
      <div className="mt-4 pt-3 border-t border-gray-800">
        <p className="text-xs text-gray-600 mb-1 font-medium">Certificate ID</p>
        <p className="font-mono text-xs text-gray-400 break-all bg-gray-800/50 px-2 py-1.5 rounded-lg">
          {cert.id}
        </p>
      </div>

      {/* Actions */}
      <div className="mt-3 flex items-center gap-2 flex-wrap">
        {onVerify && (
          <button onClick={() => onVerify(cert.id)} className="btn-secondary text-xs px-3 py-1.5">
            Verify On-Chain
          </button>
        )}
        {onGenerateProof && isActive && (
          <button onClick={() => onGenerateProof(cert)} className="btn-primary text-xs px-3 py-1.5">
            Generate ZK Proof
          </button>
        )}
        {onRevoke && isActive && (
          <button onClick={() => onRevoke(cert.id)} className="btn-danger text-xs px-3 py-1.5">
            Revoke
          </button>
        )}
      </div>

      {cert.status === 'revoked' && cert.revocationReason && (
        <p className="mt-2 text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
          Revocation reason: {cert.revocationReason}
        </p>
      )}
    </div>
  );
}

function fmtDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function calcYears(start, end) {
  const s = new Date(start);
  const e = end ? new Date(end) : new Date();
  const yrs = Math.floor((e - s) / (1000 * 60 * 60 * 24 * 365.25));
  return yrs === 1 ? '1 year' : `${yrs} years`;
}
