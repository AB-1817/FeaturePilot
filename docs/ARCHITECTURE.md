# Architecture — FeaturePilot

## Overview

FeaturePilot is structured as a **modular monolith** with a React + Vite SPA (`client/`) communicating with a Node.js + Express REST API (`server/`) backed by MongoDB via Mongoose.

```mermaid
flowchart LR
  Admin["Admin Browser (React + Vite)"] -->|"HTTP-only JWT Cookie (/api/*)"| API["Express API Server"]
  App["Client Application"] -->|"X-FeaturePilot-Key (/api/v1/evaluate)"| API
  API --> MW["Middleware (Helmet, CORS, Origin, Auth, Zod, Rate Limit)"]
  MW --> Ctrl["Controllers"]
  Ctrl --> Svc["Services (Evaluation Engine, Projects, Flags, Audit, Dashboard)"]
  Svc --> DB["MongoDB (Users, Projects, FeatureFlags, AuditLogs)"]
```

## Backend Layer Responsibilities

| Layer | Directory | Responsibility |
| --- | --- | --- |
| Config | `server/src/config/` | Environment validation (Zod), constants, MongoDB connection management |
| Models | `server/src/models/` | Mongoose schemas, unique/compound indexes, safe serialization (`toSafeJSON`) |
| Validators | `server/src/validators/` | Zod schemas for request `params`, `query`, and `body` |
| Middleware | `server/src/middleware/` | Cookie JWT auth, `X-FeaturePilot-Key` auth, Origin verification, validation, rate limiting, global error handler |
| Services | `server/src/services/` | Core business logic including the deterministic evaluation engine, diff generation, key rotation, and secret redaction |
| Controllers | `server/src/controllers/` | Thin adapters translating Express `req`/`res` to service calls |
| Routes | `server/src/routes/` | Endpoint mounting and middleware composition |
| Utils | `server/src/utils/` | `AppError`, response helpers, `asyncHandler`, SHA-256 API key utilities, slug/list normalization |

## Database Schema Summary

1. **`User`**
   - Unique lowercase `email`
   - `passwordHash` (`select: false` so it is never returned by default)
   - `role` (`admin`)
2. **`Project`**
   - Unique `slug`
   - `environmentKeys.{development,staging,production}` containing `{ keyHash, prefix, rotatedAt }` (`keyHash` has `select: false` and unique index)
   - Plaintext API keys are **never** stored
3. **`FeatureFlag`**
   - Compound unique index `{ projectId: 1, key: 1 }`
   - `environments.{development,staging,production}` each containing `{ enabled, rolloutPercentage, includedUserIds, excludedUserIds }`
4. **`AuditLog`**
   - Append-only log referencing `actorId` and `projectId`
   - Indexed on `{ projectId: 1, createdAt: -1 }` and `{ createdAt: -1 }`
   - Preserved even when flags or projects are deleted

## Key Architectural Decisions

- **Pure evaluation service:** `evaluationService.js` has zero Express or Mongoose dependencies. Both `POST /api/v1/evaluate` and `POST /api/projects/:projectId/evaluate` delegate to it so evaluation logic is never duplicated.
- **Deterministic SHA-256 bucketing:** Maps `(environment, flagKey, userId)` to `[0, 9999]`, supporting `0.01%` granularity and consistent decisions across restarts and replicas.
- **HTTP-only cookie auth:** JWTs never enter `localStorage`, reducing XSS token theft exposure.
- **Safe deletion:** Projects with existing flags cannot be deleted (`409 PROJECT_HAS_FLAGS`), and deleting a flag preserves its historical audit entries.
- **One-time secret display:** API keys are generated with `crypto.randomBytes(24)`, returned once on creation/rotation, and stored only as SHA-256 hashes.
