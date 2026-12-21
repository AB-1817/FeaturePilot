# Testing Strategy & Results — FeaturePilot

## Strategy

1. **Backend Unit Tests (`server/tests/evaluationService.test.js`)**
   - Pure tests of the deterministic evaluation engine without database or HTTP overhead.
   - Covers missing flags, disabled flags, missing environment configs, 0%/1%/20%/50%/100% rollouts, statistical distribution across 2,000 simulated users, inclusion/exclusion rules, exclusion precedence over inclusion, determinism across repeated calls, environment isolation, invalid config errors, and non-leakage of targeting lists.

2. **Backend Integration Tests (`server/tests/api.integration.test.js`)**
   - Uses `supertest` against the Express app factory (`createApp()`) and an isolated `mongodb-memory-server` database.
   - Covers login via HTTP-only cookies, invalid credential rejection, unauthorized route blocking, project creation with prefixed API keys, verifying only hashes are persisted in MongoDB, flag CRUD, validation errors, duplicate key rejection, safe project deletion blocking, audit log preservation and secret redaction, public `POST /api/v1/evaluate`, admin simulator parity, instant API key rotation invalidating the old key, and DB-backed dashboard summary stats.

3. **Frontend Component Tests (`client/tests/app.test.jsx`)**
   - Uses Vitest, React Testing Library, and jsdom.
   - Covers Login form validation, Feature Flag modal validation and normalized payload submission, Evaluation Playground decision/reason rendering, and `EmptyState` / `ErrorState` components.

## Commands

```bash
npm run test:server   # Vitest (Node + MongoDB Memory Server)
npm run test:client   # Vitest (jsdom + React Testing Library)
npm run check:server  # Node syntax checks on server entry files
npm run build         # Vite production bundle
```

## Recorded Results

### Backend (`npm run test --prefix server`)
- **Status:** PASSED
- **Test Files:** 2 passed (2)
- **Tests:** 20 passed (20)
  - `tests/evaluationService.test.js` — 14 passed (34ms)
  - `tests/api.integration.test.js` — 6 passed (8587ms)
- **Duration:** 12.41s

### Backend Syntax Check (`npm run check --prefix server`)
- **Status:** PASSED (exit code 0)

### Frontend (`npm run test --prefix client`)
- **Status:** PASSED
- **Test Files:** 1 passed (1)
- **Tests:** 4 passed (4)
  - `tests/app.test.jsx` — 4 passed (5821ms)
    - Login form validation
    - Feature flag modal key validation & normalized payload submission
    - Evaluation playground result rendering
    - `EmptyState` and `ErrorState` rendering
- **Duration:** 140.13s

### Frontend Production Build (`npm run build --prefix client`)
- **Status:** PASSED (exit code 0)
- **Output:**
  - `dist/index.html` — 0.80 kB (gzip: 0.45 kB)
  - `dist/assets/index-BNMp5U96.css` — 26.14 kB (gzip: 5.32 kB)
  - `dist/assets/index-8VtU19LF.js` — 838.99 kB (gzip: 244.32 kB)
- **Note:** Recharts contributes to the single bundle size warning (>500 kB); route-level code splitting can reduce initial load.
