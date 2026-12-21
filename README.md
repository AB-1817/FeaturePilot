# FeaturePilot

> **Ship features safely. Control every release.**

FeaturePilot is a full-stack MERN feature flag management platform that lets software teams control feature availability remotely without deploying new code. Teams can manage multiple projects, isolate **Development**, **Staging**, and **Production** environments with unique hashed API keys, perform deterministic percentage rollouts, target or exclude individual users, evaluate flags via REST API or dashboard playground, and track every configuration change through an immutable audit log.

> **Important:** Feature flags are rollout controls, **not** authorization mechanisms. Never rely on client-side flag evaluation as a substitute for server-side access control.

---

## Problem Statement

Shipping a new feature to 100% of users immediately carries risk. For example, an e-commerce team releasing **AI Product Recommendations** to 10,000 users wants to:

1. Expose the feature to **20%** of users first.
2. Monitor stability and behavior.
3. Increase availability to **50%**, then **100%**.
4. Disable it immediately (kill switch) if an issue occurs.

FeaturePilot provides this control plane through a centralized dashboard and a deterministic evaluation API.

---

## Key Features

- **Project Management:** Create, update, and safely delete projects (deletion is blocked while flags exist).
- **Environment Isolation & Key Management:** Separate `development`, `staging`, and `production` environments per project with cryptographically secure random API keys (`fp_dev_`, `fp_stg_`, `fp_prd_`). Only SHA-256 hashes are stored in MongoDB; plaintext keys are shown once on creation or rotation.
- **Instant Key Rotation:** Rotating a key immediately invalidates the old key and records an audit event.
- **Feature Flag CRUD:** Create, search, filter, update, and delete flags with independent per-environment configurations.
- **Deterministic Rollout Engine:** SHA-256 hashing maps `(environment, flagKey, userId)` to a bucket in `[0, 9999]` (0.01% precision). Never uses `Math.random()`.
- **User Targeting:** Explicit inclusion and exclusion lists, where exclusion always takes precedence over inclusion.
- **Public Evaluation API (`POST /api/v1/evaluate`):** Authenticates integrated apps via the `X-FeaturePilot-Key` header without exposing targeting lists or secrets.
- **Evaluation Playground:** Simulates flag decisions directly in the dashboard using the exact same backend evaluation service.
- **Immutable Audit Logs:** Tracks project, flag, rollout, targeting, and key rotation changes with secret redaction. Logs survive entity deletion.
- **Real Dashboard Metrics:** All summary counts, environment charts, and recent activity come live from MongoDB.
- **Secure Admin Auth:** HTTP-only JWT cookie authentication, bcrypt password hashing, Origin header checks, Helmet headers, CORS controls, and login rate limiting. No public registration and no `localStorage` tokens.

---

## Technology Stack

- **Frontend:** React 18, Vite, JavaScript, Tailwind CSS, React Router, Axios, TanStack Query, React Hook Form, Zod, Lucide React, Recharts
- **Backend:** Node.js (20+), Express.js, JavaScript (ESM), Mongoose, MongoDB, Zod, jsonwebtoken, bcryptjs, cookie-parser, Helmet, CORS, express-rate-limit
- **Testing:** Vitest, Supertest, MongoDB Memory Server, React Testing Library, jsdom

---

## Architecture Overview

FeaturePilot uses a modular monolithic architecture with clear separation between routes, controllers, services, validators, middleware, and Mongoose models. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for full details and data flow diagrams.

```
FeaturePilot/
├── client/                  # React + Vite frontend
│   ├── src/
│   │   ├── api/             # Centralized Axios client & endpoint modules
│   │   ├── components/      # Reusable UI & feature flag modal components
│   │   ├── hooks/           # Auth & toast context hooks
│   │   ├── layouts/         # Responsive dark-sidebar app shell
│   │   ├── pages/           # Login, Dashboard, Projects, Flags, Playground, Audit Logs, API Keys
│   │   ├── routes/          # ProtectedRoute wrapper
│   │   └── utils/           # Constants, formatters, CSV parsing
│   └── tests/               # React Testing Library unit tests
├── server/                  # Node.js + Express backend
│   ├── src/
│   │   ├── config/          # Constants, Zod-validated env, MongoDB connector
│   │   ├── controllers/     # Thin HTTP handlers
│   │   ├── middleware/      # Auth, API key auth, Origin check, Zod validation, rate limits, error handler
│   │   ├── models/          # User, Project, FeatureFlag, AuditLog schemas
│   │   ├── routes/          # Express route definitions
│   │   ├── services/        # Evaluation engine, auth, project, flag, audit, dashboard services
│   │   ├── utils/           # AppError, API responses, asyncHandler, API key crypto, normalization
│   │   ├── validators/      # Zod request schemas
│   │   ├── app.js           # Express app factory
│   │   └── server.js        # Server entry point
│   ├── scripts/seedAdmin.js # CLI administrator provisioning script
│   └── tests/               # Evaluation unit tests + Supertest/MongoMemoryServer integration tests
├── docs/                    # Architecture, API, Testing, Security, Limitations, Code0 usage
├── .env.example
└── package.json
```

---

## Feature Evaluation Algorithm

Implemented in `server/src/services/evaluationService.js` as a pure, independently tested service:

1. Flag missing → `{ enabled: false, reason: "flag_not_found" }`
2. Environment config missing or `enabled !== true` → `{ enabled: false, reason: "flag_disabled" }`
3. `userId` in `excludedUserIds` → `{ enabled: false, reason: "user_excluded" }`
4. `userId` in `includedUserIds` → `{ enabled: true, reason: "user_included" }`
5. Deterministic percentage rollout → `{ enabled: bucket < threshold, reason: "percentage_rollout" }`

```js
// bucket is an integer in [0, 9999]
const digest = crypto.createHash('sha256')
  .update(`${environment}:${flagKey}:${userId}`, 'utf8')
  .digest();
const bucket = digest.readUInt32BE(0) % 10000;
const threshold = Math.round(rolloutPercentage * 100);
const enabled = bucket < threshold;
```

---

## Setup & Local Development

### Prerequisites

- **Node.js 20+** (verified on Node `v22.14.0`)
- **MongoDB** (local instance or MongoDB Atlas connection URI)

### 1. Install dependencies

```bash
npm install --prefix server
npm install --prefix client
```

### 2. Configure environment variables

Copy `.env.example` to `server/.env` and set your values:

```bash
cp .env.example server/.env
```

Required variables:

| Variable | Description |
| --- | --- |
| `NODE_ENV` | `development`, `test`, or `production` |
| `PORT` | Backend server port (default `5000`) |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret for signing admin JWT cookies (16+ chars; use 32+ random chars in prod) |
| `JWT_EXPIRES_IN` | JWT expiration (default `1d`) |
| `CLIENT_ORIGIN` | Allowed frontend origin(s) for CORS & Origin check (default `http://localhost:5173`) |
| `COOKIE_SECURE` | Set `true` behind HTTPS in production (`false` for localhost HTTP) |
| `COOKIE_SAME_SITE` | `lax`, `strict`, or `none` (default `lax`) |
| `LOGIN_RATE_LIMIT_WINDOW_MS` | Rate limit window in ms (default `900000`) |
| `LOGIN_RATE_LIMIT_MAX` | Max login attempts per window (default `10`) |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Used only by `seedAdmin.js` |

### 3. Seed the initial administrator

```bash
npm run seed:admin
```

### 4. Run backend & frontend

In two terminals:

```bash
# Terminal 1 — Express API (http://localhost:5000)
npm run dev:server

# Terminal 2 — React + Vite UI (http://localhost:5173)
npm run dev:client
```

Vite proxies `/api` requests to `http://localhost:5000` so HTTP-only cookies work seamlessly during local development.

---

## Running Tests & Build

```bash
# Backend unit + integration tests (uses MongoDB Memory Server)
npm run test:server

# Frontend component tests (Vitest + React Testing Library)
npm run test:client

# Backend syntax check
npm run check:server

# Production frontend build
npm run build
```

See [docs/TESTING.md](docs/TESTING.md) for the testing strategy and recorded results.

---

## Documentation

- [ARCHITECTURE.md](docs/ARCHITECTURE.md) — Module responsibilities, data model, and request flows
- [API.md](docs/API.md) — REST endpoints, request/response contracts, and authentication
- [TESTING.md](docs/TESTING.md) — Testing strategy, commands, and actual results
- [SECURITY.md](docs/SECURITY.md) — Authentication, API key hashing, CSRF/Origin controls, and limitations
- [KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md) — Current limitations and future roadmap
- [CODE0_USAGE.md](docs/CODE0_USAGE.md) — Code0 VS Code extension activity log (pending genuine sessions)

---

## AI Development Tool Usage & Code0

This repository includes a structured template in [docs/CODE0_USAGE.md](docs/CODE0_USAGE.md) for recording 4 genuine Code0 VS Code extension checkpoints (`frigga.code0`):
1. Architecture review
2. Feature evaluation engine review
3. API validation and security review
4. Testing and debugging

No Code0 activities have been fabricated. Complete each entry only after running the actual session inside VS Code with Code0.

---

## Screenshots

Screenshots of the running application (Login, Dashboard, Projects, Feature Flags, Evaluation Playground, Audit Logs, API Keys) can be captured once connected to a live MongoDB instance and added under `docs/screenshots/`.
