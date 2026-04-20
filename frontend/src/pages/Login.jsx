import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Alert from '../components/Alert';

const DEMO_CREDS = [
  { username: 'admin',     password: 'Admin@123',    role: 'admin',    label: 'Admin',    color: 'border-purple-500/30 hover:border-purple-500/60 hover:bg-purple-500/5' },
  { username: 'employer1', password: 'Employer@123', role: 'employer', label: 'Employer', color: 'border-blue-500/30 hover:border-blue-500/60 hover:bg-blue-500/5' },
  { username: 'employee1', password: 'Employee@123', role: 'employee', label: 'Employee', color: 'border-emerald-500/30 hover:border-emerald-500/60 hover:bg-emerald-500/5' },
  { username: 'verifier1', password: 'Verifier@123', role: 'verifier', label: 'Verifier', color: 'border-orange-500/30 hover:border-orange-500/60 hover:bg-orange-500/5' },
];

const ROLE_REDIRECT = { admin: '/admin', employer: '/employer', employee: '/employee', verifier: '/verify' };

export default function Login() {
  const { login, loading } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const result = await login(form.username, form.password);
    if (result.success) navigate(ROLE_REDIRECT[result.user.role] || '/');
    else setError(result.error);
  };

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background glow */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/3 w-96 h-96 bg-violet-600/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/3 w-80 h-80 bg-blue-600/10 rounded-full blur-3xl" />
      </div>

      <div className="w-full max-w-md relative z-10">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-violet-600 to-blue-600 rounded-2xl mb-5 shadow-2xl shadow-violet-900/50">
            <svg className="w-9 h-9 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-white">Employee Experience</h1>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-violet-400 to-blue-400 bg-clip-text text-transparent">
            Validation Platform
          </h2>
          <p className="text-gray-500 text-sm mt-2">Blockchain-powered credential verification</p>
        </div>

        {/* Card */}
        <div className="card-glow">
          <h3 className="text-lg font-semibold text-gray-100 mb-5">Sign in to your account</h3>

          {error && <div className="mb-4"><Alert type="error" message={error} onClose={() => setError('')} /></div>}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Username</label>
              <input className="input" name="username" value={form.username}
                onChange={handleChange} placeholder="Enter username" autoComplete="username" required />
            </div>
            <div>
              <label className="label">Password</label>
              <input className="input" type="password" name="password" value={form.password}
                onChange={handleChange} placeholder="Enter password" autoComplete="current-password" required />
            </div>
            <button type="submit" className="btn-primary w-full py-2.5" disabled={loading}>
              {loading ? 'Authenticating...' : 'Sign In'}
            </button>
          </form>

          {/* Demo accounts */}
          <div className="mt-6 pt-5 border-t border-gray-800">
            <p className="text-xs text-gray-600 text-center mb-3 font-medium uppercase tracking-wide">Demo Accounts</p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_CREDS.map((c) => (
                <button key={c.username} onClick={() => setForm({ username: c.username, password: c.password })}
                  className={`text-left px-3 py-2.5 rounded-xl border bg-transparent transition-all ${c.color}`}>
                  <p className="text-sm font-semibold text-gray-300">{c.label}</p>
                  <p className="text-xs text-gray-500 font-mono">{c.username}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Tech badges */}
        <div className="flex justify-center gap-2 mt-6 flex-wrap">
          {['Hyperledger Fabric', 'ZK Proofs', 'W3C DID', 'JWT RBAC'].map((t) => (
            <span key={t} className="text-xs text-gray-600 bg-gray-900 border border-gray-800 px-2.5 py-1 rounded-full">{t}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
