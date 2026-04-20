import React, { useEffect, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { employeeAPI, experienceAPI } from '../services/api';
import CertificateCard from '../components/CertificateCard';
import Alert from '../components/Alert';
import LoadingSpinner from '../components/LoadingSpinner';

// ── Overview ──────────────────────────────────────────────────────────────────
function Overview() {
  const { user } = useAuth();
  const [stats, setStats] = useState({ employees: 0, certs: 0, active: 0, revoked: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([employeeAPI.list(), experienceAPI.getByEmployer(user.id)])
      .then(([e, c]) => {
        const certs = c.data.certificates;
        setStats({ employees: e.data.employees.length, certs: certs.length, active: certs.filter(x => x.status === 'active').length, revoked: certs.filter(x => x.status === 'revoked').length });
      }).finally(() => setLoading(false));
  }, [user.id]);

  if (loading) return <LoadingSpinner />;

  const statCards = [
    { label: 'Employees', value: stats.employees, color: 'text-blue-400',    icon: '👥' },
    { label: 'Total Certs', value: stats.certs,   color: 'text-gray-200',    icon: '🪪' },
    { label: 'Active',      value: stats.active,  color: 'text-emerald-400', icon: '✅' },
    { label: 'Revoked',     value: stats.revoked, color: 'text-red-400',     icon: '🚫' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-100">Employer Dashboard</h1>
        <p className="text-gray-500 mt-1">{user.organization || user.name}</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {statCards.map((s) => (
          <div key={s.label} className="stat-card">
            <p className="text-2xl mb-1">{s.icon}</p>
            <p className={`text-3xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-sm text-gray-500 mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="card bg-gradient-to-br from-violet-600/10 to-blue-600/10 border-violet-500/20">
        <p className="text-sm text-gray-300 font-medium">Logged in as <span className="text-violet-400 font-semibold">{user.name}</span></p>
        <p className="text-xs text-gray-500 mt-1 font-mono">DID: {user.did}</p>
      </div>
    </div>
  );
}

// ── Employees ─────────────────────────────────────────────────────────────────
function Employees() {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', department: '' });
  const [submitting, setSubmitting] = useState(false);
  const [credentials, setCredentials] = useState(null);

  const load = () =>
    employeeAPI.list()
      .then(({ data }) => setEmployees(data.employees))
      .catch(() => setAlert({ type: 'error', msg: 'Failed to load employees' }))
      .finally(() => setLoading(false));

  useEffect(() => { load(); }, []);

  const handleRegister = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setCredentials(null);
    try {
      const { data } = await employeeAPI.register(form);
      setCredentials(data.loginCredentials);
      setForm({ name: '', email: '', department: '' });
      load();
    } catch (err) {
      setAlert({ type: 'error', msg: err.response?.data?.error || 'Registration failed' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-100">Employees</h1>

      {alert && <Alert type={alert.type} message={alert.msg} onClose={() => setAlert(null)} />}

      {credentials && (
        <div className="card border-2 border-emerald-500/30 bg-emerald-500/5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-emerald-300 flex items-center gap-2">🔑 Login Credentials Created</h3>
            <button onClick={() => setCredentials(null)} className="text-gray-500 hover:text-gray-300">✕</button>
          </div>
          <p className="text-sm text-gray-400 mb-4">Share these with the employee. Password cannot be retrieved again.</p>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-gray-800 rounded-xl p-3 border border-gray-700">
              <p className="text-xs text-gray-500 mb-1">Username</p>
              <p className="font-mono font-bold text-gray-100 text-lg">{credentials.username}</p>
            </div>
            <div className="bg-gray-800 rounded-xl p-3 border border-gray-700">
              <p className="text-xs text-gray-500 mb-1">Temporary Password</p>
              <p className="font-mono font-bold text-violet-300 text-lg">{credentials.tempPassword}</p>
            </div>
          </div>
          <p className="text-xs text-gray-600 mt-3">Employee should log in at <strong className="text-gray-400">localhost:3000</strong> with role: employee</p>
        </div>
      )}

      <div className="card">
        <h2 className="section-title mb-4">Register New Employee</h2>
        <form onSubmit={handleRegister} className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className="label">Full Name</label>
            <input className="input" value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Alice Johnson" required />
          </div>
          <div>
            <label className="label">Email</label>
            <input className="input" type="email" value={form.email} onChange={(e) => setForm(f => ({ ...f, email: e.target.value }))} placeholder="alice@company.com" required />
          </div>
          <div>
            <label className="label">Department</label>
            <input className="input" value={form.department} onChange={(e) => setForm(f => ({ ...f, department: e.target.value }))} placeholder="Engineering" />
          </div>
          <div className="sm:col-span-3">
            <button className="btn-primary" disabled={submitting}>
              {submitting ? 'Registering on Ledger...' : '+ Register Employee'}
            </button>
          </div>
        </form>
      </div>

      <div className="space-y-3">
        {employees.length === 0 ? (
          <div className="card text-center py-12 text-gray-600">
            <p className="text-3xl mb-2">👥</p>
            <p>No employees registered yet</p>
          </div>
        ) : employees.map((emp) => (
          <div key={emp.id} className="card flex items-start justify-between">
            <div>
              <p className="font-semibold text-gray-100">{emp.name}</p>
              <p className="text-sm text-gray-400 mt-0.5">{emp.email} · {emp.department || 'No department'}</p>
              <p className="text-xs font-mono text-violet-500 mt-1 break-all">{emp.did}</p>
            </div>
            <span className={emp.status === 'active' ? 'badge-active' : 'badge-revoked shrink-0'}>{emp.status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Issue Experience Certificate ──────────────────────────────────────────────
function IssueCertificate() {
  const { user } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [alert, setAlert] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ employeeId: '', employeeDID: '', jobTitle: '', department: '', startDate: '', endDate: '', skills: '' });

  useEffect(() => {
    employeeAPI.list().then(({ data }) => setEmployees(data.employees));
  }, []);

  const handleEmployeeChange = (e) => {
    const emp = employees.find(x => x.id === e.target.value);
    setForm(f => ({ ...f, employeeId: e.target.value, employeeDID: emp?.did || '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = { ...form, skills: form.skills.split(',').map(s => s.trim()).filter(Boolean), endDate: form.endDate || undefined };
      const { data } = await experienceAPI.issue(payload);
      setAlert({ type: 'success', msg: `Experience certificate issued! ID: ${data.certificate.id}` });
      setForm({ employeeId: '', employeeDID: '', jobTitle: '', department: '', startDate: '', endDate: '', skills: '' });
    } catch (err) {
      setAlert({ type: 'error', msg: err.response?.data?.error || 'Failed to issue certificate' });
    } finally {
      setSubmitting(false);
    }
  };

  const f = (field) => ({ value: form[field], onChange: (e) => setForm(p => ({ ...p, [field]: e.target.value })) });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-100">Issue Experience Certificate</h1>
        <p className="text-gray-500 text-sm mt-1">Creates a W3C Verifiable Credential and commits it as a block on the ledger</p>
      </div>

      {alert && <Alert type={alert.type} message={alert.msg} onClose={() => setAlert(null)} />}

      <div className="card max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Select Employee</label>
            <select className="input" value={form.employeeId} onChange={handleEmployeeChange} required>
              <option value="">-- Select employee --</option>
              {employees.map(emp => (
                <option key={emp.id} value={emp.id}>{emp.name} ({emp.email})</option>
              ))}
            </select>
          </div>

          {form.employeeDID && (
            <div className="text-xs font-mono text-violet-400 bg-violet-500/5 border border-violet-500/15 rounded-lg px-3 py-2 break-all">
              DID: {form.employeeDID}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Job Title</label>
              <input className="input" {...f('jobTitle')} placeholder="Software Engineer" required />
            </div>
            <div>
              <label className="label">Department</label>
              <input className="input" {...f('department')} placeholder="Engineering" />
            </div>
            <div>
              <label className="label">Start Date</label>
              <input className="input" type="date" {...f('startDate')} required />
            </div>
            <div>
              <label className="label">End Date (blank = current)</label>
              <input className="input" type="date" {...f('endDate')} />
            </div>
          </div>

          <div>
            <label className="label">Skills (comma-separated)</label>
            <input className="input" {...f('skills')} placeholder="React, Node.js, AWS, Blockchain" />
          </div>

          <button className="btn-primary w-full py-3" disabled={submitting}>
            {submitting ? 'Writing to Ledger...' : '⛓ Issue Experience Certificate on Blockchain'}
          </button>
        </form>
      </div>

      <IssuedCertificates employerId={user.id} />
    </div>
  );
}

function IssuedCertificates({ employerId }) {
  const [certs, setCerts] = useState([]);
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    experienceAPI.getByEmployer(employerId).then(({ data }) => setCerts(data.certificates));
  }, [employerId]);

  const handleRevoke = async (certId) => {
    const reason = window.prompt('Enter revocation reason:');
    if (!reason) return;
    try {
      await experienceAPI.revoke(certId, reason);
      setAlert({ type: 'success', msg: 'Certificate revoked on-chain' });
      setCerts(prev => prev.map(c => c.id === certId ? { ...c, status: 'revoked', revocationReason: reason } : c));
    } catch (err) {
      setAlert({ type: 'error', msg: err.response?.data?.error || 'Revocation failed' });
    }
  };

  return (
    <div>
      <h2 className="section-title mb-4">Issued Experience Certificates</h2>
      {alert && <Alert type={alert.type} message={alert.msg} onClose={() => setAlert(null)} />}
      {certs.length === 0 ? (
        <div className="card text-center py-12 text-gray-600">
          <p className="text-3xl mb-2">📋</p>
          <p>No certificates issued yet</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {certs.map(cert => <CertificateCard key={cert.id} cert={cert} onRevoke={handleRevoke} role="employer" />)}
        </div>
      )}
    </div>
  );
}

export default function EmployerDashboard() {
  return (
    <Routes>
      <Route index element={<Overview />} />
      <Route path="employees" element={<Employees />} />
      <Route path="issue" element={<IssueCertificate />} />
    </Routes>
  );
}
