require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const { port } = require('./config');

const authRoutes = require('./routes/auth');
const employeeRoutes = require('./routes/employee');
const experienceRoutes = require('./routes/experience');
const zkRoutes = require('./routes/zk');
const identityRoutes = require('./routes/identity');
const auditRoutes = require('./routes/audit');
const explorerRoutes = require('./routes/explorer');

const app = express();

// ── Security middleware ───────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ── Request parsing ───────────────────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));

// ── Logging ───────────────────────────────────────────────────────────────────
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('combined'));
}

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    ledgerMode: process.env.LEDGER_MODE || 'memory',
    timestamp: new Date().toISOString(),
  });
});

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/experience', experienceRoutes);
app.use('/api/zk', zkRoutes);
app.use('/api/identity', identityRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/explorer', explorerRoutes);

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[App] Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(port, () => {
  console.log(`[App] EMPL Backend running on port ${port}`);
  console.log(`[App] Ledger mode: ${process.env.LEDGER_MODE || 'memory'}`);
});

module.exports = app;
