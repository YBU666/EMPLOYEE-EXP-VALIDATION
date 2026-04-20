import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = {
  employee: [
    { to: '/employee',          label: 'My Certificates',           icon: '🪪' },
    { to: '/employee/zk',       label: 'ZK Proofs',                 icon: '🔐' },
    { to: '/employee/identity', label: 'My Identity (DID)',         icon: '👤' },
  ],
  employer: [
    { to: '/employer',           label: 'Dashboard',                icon: '📊' },
    { to: '/employer/employees', label: 'Employees',                icon: '👥' },
    { to: '/employer/issue',     label: 'Issue Experience Cert',    icon: '📋' },
  ],
  verifier: [
    { to: '/verify',    label: 'Verify Certificate', icon: '✅' },
    { to: '/verify/zk', label: 'Verify ZK Proof',    icon: '🔍' },
  ],
  admin: [
    { to: '/admin',           label: 'Network Dashboard', icon: '🛡️' },
    { to: '/admin/audit',     label: 'Audit Logs',        icon: '📜' },
    { to: '/admin/explorer',  label: 'Block Explorer',    icon: '🔗' },
    { to: '/admin/employees', label: 'All Employees',     icon: '👥' },
  ],
};

export default function Sidebar() {
  const { user } = useAuth();
  if (!user) return null;
  const items = NAV_ITEMS[user.role] || [];

  return (
    <aside className="w-60 min-h-screen bg-gray-950 border-r border-gray-800/60 flex-shrink-0">
      <nav className="p-3 pt-4 space-y-0.5">
        <p className="text-xs font-semibold text-gray-600 uppercase tracking-widest px-3 mb-3">
          Navigation
        </p>
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to.split('/').length === 2}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                isActive ? 'nav-link-active' : 'nav-link'
              }`
            }
          >
            <span className="text-base w-5 text-center">{item.icon}</span>
            {item.label}
          </NavLink>
        ))}
      </nav>

      {/* Blockchain indicator */}
      <div className="mx-3 mt-6 p-3 rounded-xl bg-gray-900 border border-gray-800">
        <div className="flex items-center gap-2 mb-2">
          <span className="glow-dot"></span>
          <p className="text-xs font-semibold text-gray-300">Hyperledger Fabric</p>
        </div>
        <p className="text-xs text-gray-500">empl-channel · Org1MSP</p>
        <p className="text-xs text-gray-600 mt-0.5">Memory Ledger Mode</p>
      </div>
    </aside>
  );
}
