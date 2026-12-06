# MediVora AI — Multi-Hospital Healthcare Supply Intelligence Platform

**Predict Shortages. Prevent Waste. Connect Healthcare.**

> *"Medicines are not always unavailable. Sometimes, they are simply invisible to the facilities that need them."*

MediVora AI is a full-stack, multi-hospital healthcare medicine supply intelligence and redistribution platform designed to scale to **600+ independent healthcare facilities** with strict hospital-level data isolation, atomic stock reservation, and explainable AI forecasting.

---

## Architecture

```
600+ Healthcare Facilities
         │
React 18 + TypeScript + Vite + Three.js + Recharts Frontend
         │  (JWT Auth + /api Service Layer + Local Demo Fallback)
Express + TypeScript + Zod + Argon2 + Helmet + Rate-Limit API
         │
PostgreSQL 15+ (Prisma Schema + Row-Level Security + Atomic Locks)
         │
5 Server-Side AI Intelligence Engines + Background Snapshot Scheduler
```

---

## Key Capabilities

1. **Cinematic 3D WebGL Intro**: Real-time Three.js PBR blue & frosted-white glass capsule with floating micro-granules, burst shards, and **Skip Intro / Replay Cinematic Intro**.
2. **Multi-Hospital Auth & RBAC**: JWT sessions, Argon2 password hashing, 5 roles (`NETWORK_ADMIN`, `HOSPITAL_ADMIN`, `INVENTORY_MANAGER`, `FACILITY_MANAGER`, `READ_ONLY_AUDITOR`), and strict server-side facility isolation.
3. **5 AI Intelligence Engines**:
   - **Shortage Prediction** (`forecastingEngine.ts`): Weighted Moving Average (45% 7d, 35% 8–30d, 20% 31–90d).
   - **Expiry Intelligence** (`expiryEngine.ts`): FEFO batch classification & transfer safety guardrails.
   - **Smart Redistribution** (`redistributionEngine.ts`): Donor-receiver matching with atomic stock reservation & idempotency keys.
   - **Intelligent Procurement** (`procurementEngine.ts`): Net-demand PO planning accounting for incoming transfers.
   - **Explainable AI Decision Centre** (`decisionEngine.ts`): Rationale, supporting telemetry, confidence, and uncertainty notes.
4. **600-Facility Scale Simulation**: Benchmark 6, 100, 300, or 600 facilities via `POST /api/admin/scale-simulate` or `prisma/seed.ts --scale=600`.

---

## Installation & Execution

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env

# 3. Run all frontend & backend tests (Vitest + Supertest)
npm test

# 4. Start the backend API server (http://localhost:4000)
npm run server:dev

# 5. Start the frontend Vite dev server (http://localhost:5173)
npm run dev

# 6. Build frontend for production
npm run build
```

### PostgreSQL & Prisma Setup (Production Database)

```bash
# Apply SQL migrations (includes CHECK constraints, indexes & Row-Level Security)
npm run prisma:migrate

# Seed baseline 6-facility, 16-medicine, 38-SKU dataset
npm run prisma:seed

# Seed 600-facility network dataset
npm run prisma:seed:600
```

### Demo Hospital Accounts (`Password: MediVora@2026!`)
- **Network Admin**: `admin@medivora.health`
- **Hospital Admin (FAC-01)**: `hosp.fac01@medivora.health`
- **Inventory Manager (FAC-01)**: `inv.fac01@medivora.health`
- **Facility Manager (FAC-02)**: `mgr.fac02@medivora.health`
- **Read-Only Auditor (FAC-01)**: `auditor@medivora.health`
