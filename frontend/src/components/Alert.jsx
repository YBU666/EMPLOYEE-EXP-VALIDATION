import React from 'react';

const STYLES = {
  success: 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300',
  error:   'bg-red-500/10 border-red-500/25 text-red-300',
  info:    'bg-blue-500/10 border-blue-500/25 text-blue-300',
  warning: 'bg-amber-500/10 border-amber-500/25 text-amber-300',
};
const ICONS = { success: '✓', error: '✕', info: 'ℹ', warning: '⚠' };

export default function Alert({ type = 'info', message, onClose }) {
  if (!message) return null;
  return (
    <div className={`flex items-start gap-3 p-4 rounded-xl border ${STYLES[type]}`}>
      <span className="text-base mt-0.5 shrink-0">{ICONS[type]}</span>
      <span className="flex-1 text-sm">{message}</span>
      {onClose && (
        <button onClick={onClose} className="shrink-0 opacity-60 hover:opacity-100 text-sm">✕</button>
      )}
    </div>
  );
}
