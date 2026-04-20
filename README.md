# EMPL — Blockchain Employee Experience Verification

A full-stack decentralized application for issuing, managing, and verifying employee experience certificates using Hyperledger Fabric, Zero-Knowledge Proofs, and W3C Decentralized Identifiers (DIDs).

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Frontend (React)                      │
│  Login · Employee · Employer · Verifier · Admin         │
└──────────────────────┬──────────────────────────────────┘
                       │ REST (JWT)
┌──────────────────────▼──────────────────────────────────┐
│               Backend (Node.js + Express)                │
│  auth · employee · experience · zk · identity · audit   │
│  JWT middleware · RBAC · DID service · ZK service       │
└──────────────────────┬──────────────────────────────────┘
                       │ gRPC (Fabric) / in-memory
┌──────────────────────▼──────────────────────────────────┐
│            Hyperledger Fabric / Memory Ledger            │
│  EmployeeContract: register · issue · verify · revoke   │
│  DID store · ZK proof store · Audit log                 │
└─────────────────────────────────────────────────────────┘
```

### Roles
| Role | Capabilities |
|------|-------------|
| `admin` | Full access, audit logs, chain explorer |
| `employer` | Register employees, issue/revoke certificates |
| `employee` | View own certs, generate ZK proofs |
| `verifier` | Verify certificates, verify ZK proofs |

---

## Quick Start (In-Memory Mode)

No blockchain needed — runs entirely in process memory.

### Prerequisites
- Node.js 18+
- npm

### 1. Backend
```bash
cd backend
cp .env.example .env
npm install
npm run dev
# Runs on http://localhost:3001
```

### 2. Frontend
```bash
cd frontend
npm install
npm start
# Opens http://localhost:3000
```

### 3. Demo accounts (auto-seeded)

| Username | Password | Role |
|----------|----------|------|
| `admin` | `Admin@123` | Admin |
| `employer1` | `Employer@123` | Employer |
| `employee1` | `Employee@123` | Employee |
| `verifier1` | `Verifier@123` | Verifier |

---

## Demo Flow

### Issuing & Verifying a Certificate

1. **Login as Employer** (`employer1`)
2. Go to **Employees** → Register an employee (name, email, department)
3. Go to **Issue Certificate** → Fill form → Submit
4. Copy the Certificate ID from the response
5. **Login as Verifier** (`verifier1`)
6. Go to **Verify Certificate** → Paste ID → Verify
7. See on-chain verification result + credential hash integrity check

### Zero-Knowledge Proof

1. **Login as Employer** → issue a certificate with a start date 2+ years ago
2. **Login as Employee** (`employee1`) → go to **My Certificates**
3. Click **ZK Proof** on a certificate → set minimum years → Generate
4. Copy the **Proof ID**
5. **Login as Verifier** → **Verify ZK Proof** → paste Proof ID
6. Verifier sees "Employee has proven at least N years" — no private data

### Admin Audit Trail

1. **Login as Admin** (`admin`)
2. Go to **Audit Logs** → filter by action or actor
3. Go to **Chain Explorer** → browse all registered entities

---

## Fabric Mode (Production)

### Prerequisites
- Docker + Docker Compose
- Hyperledger Fabric binaries (`cryptogen`, `configtxgen`, `peer`)

### Setup
```bash
# Download Fabric binaries to fabric-network/bin/
curl -sSL https://bit.ly/2ysbOFE | bash -s -- 2.5.0 1.5.0
mv fabric-samples/bin fabric-network/

# Start the network, create channel, deploy chaincode
cd docker
chmod +x network.sh
./network.sh up

# Backend in Fabric mode
cd backend
LEDGER_MODE=fabric npm run dev
```

### ZK Circuit Compilation (for real proofs)
```bash
# Install circom
npm i -g circom

# Compile circuit + generate proving keys
cd backend
npm run setup:zk

# Update .env with compiled paths
ZK_WASM_PATH=./circuits/compiled/experience.wasm
ZK_ZKEY_PATH=./circuits/compiled/experience_final.zkey
ZK_VKEY_PATH=./circuits/compiled/verification_key.json
```

Without compilation, ZK runs in **mock mode** (deterministic, same interface, dev use only).

---

## API Reference

### Auth
```
POST /api/auth/register   { username, password, role, name, organization }
POST /api/auth/login      { username, password }
GET  /api/auth/me         (requires JWT)
```

### Employee
```
POST /api/employees              { name, email, department }       [employer]
GET  /api/employees              list employees                    [employer, admin]
GET  /api/employees/:id          get employee                      [auth]
```

### Experience
```
POST /api/experience             issue certificate                 [employer]
GET  /api/experience/employee/:id  certs for employee             [auth]
GET  /api/experience/employer/:id  certs by employer              [employer, admin]
GET  /api/experience/:certId     get certificate                   [auth]
POST /api/experience/:certId/verify  verify on-chain              [auth]
POST /api/experience/:certId/revoke  { reason }                   [employer, admin]
```

### ZK Proofs
```
POST /api/zk/generate    { certId, minYears, employeeDID }        [employee]
POST /api/zk/verify      { proofId }                              [auth]
GET  /api/zk/:proofId    get stored proof                         [auth]
```

### Identity
```
GET /api/identity/:did   resolve DID document                     [auth]
```

### Audit
```
GET /api/audit           { action?, actorId?, limit?, offset? }   [admin]
```

---

## Security Design

| Concern | Approach |
|---------|----------|
| Auth | JWT (RS256-equivalent, HS256 in dev) with 24h expiry |
| RBAC | Middleware `roleCheck(...roles)` on every route |
| DID | SHA-256 based `did:empl:` method, W3C DID Document |
| Biometrics | SHA-256 + per-user salt; raw data never stored |
| ZK Privacy | groth16 proofs via snarkjs; private inputs never leave client |
| Credential integrity | SHA-256 hash of VC document verified on every check |
| Input validation | express-validator on all inputs |
| Transport | Helmet, CORS origin whitelist |
| Chaincode | MSP-enforced role checks per transaction |

---

## Project Structure

```
empl/
├── backend/
│   ├── src/
│   │   ├── config/index.js          Config + env
│   │   ├── middleware/              auth.js · roleCheck.js · validate.js
│   │   ├── routes/                  auth · employee · experience · zk · identity · audit
│   │   └── services/
│   │       ├── ledger/              index.js · memoryAdapter.js · fabricAdapter.js
│   │       ├── did.js               DID generation + W3C VC
│   │       ├── zk.js                snarkjs groth16 + mock fallback
│   │       └── biometric.js         SHA-256 biometric hashing
│   ├── circuits/
│   │   ├── experience.circom        ZK circuit (circom 2.0)
│   │   └── compiled/               (generated by setup:zk)
│   └── scripts/setupZk.js          Circuit compilation helper
├── chaincode/
│   ├── lib/employeeContract.js      Fabric smart contract
│   └── index.js
├── frontend/
│   └── src/
│       ├── context/AuthContext.jsx
│       ├── services/api.js          Axios API client
│       ├── components/              Navbar · Sidebar · CertificateCard · Alert
│       └── pages/                   Login · Employee · Employer · Verify · Admin
└── docker/
    ├── docker-compose.yml
    ├── configtx.yaml
    ├── crypto-config.yaml
    └── network.sh
```
