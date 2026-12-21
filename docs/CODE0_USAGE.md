# Code0 Usage Record — FeaturePilot

Official VS Code Extension: `frigga.code0`  
https://marketplace.visualstudio.com/items?itemName=frigga.code0

> **Integrity Notice:** This file records 3 genuine Code0 sessions conducted inside VS Code (`frigga.code0`), including the exact prompts used, assistance received, independent verification performed, and outcomes.

---

## Activity 1 — Architecture Review

- **Status:** Completed
- **Task:** Ask Code0 to review the MongoDB models (`User`, `Project`, `FeatureFlag`, `AuditLog`), service separation, and Express middleware architecture.
- **Prompt used in Code0:** `Review the Mongoose schemas in server/src/models/ (User.js, Project.js, FeatureFlag.js, AuditLog.js) and the service separation in server/src/services/. Are there any indexing gaps, tight coupling between controllers and models, or schema edge cases we should improve?`
- **Assistance received from Code0:**
  - Confirmed controllers are thin and services encapsulate business logic, noting minor direct model imports in `middleware/auth.js` (`User`) and cross-model aggregation in `projectService.js`.
  - Highlighted potential indexing opportunities (`FeatureFlag.tags`, `AuditLog` compound `{ projectId, action, createdAt: -1 }`, `Project.createdBy`).
  - Flagged `Project.environmentKeys.*.keyHash` `select: false`, `User.role` enum (`['admin']`), and `includedUserIds`/`excludedUserIds` being `[String]` instead of `[ObjectId]`.
- **Independent verification performed:**
  - Inspected `server/src/models/Project.js` and confirmed `keyHash` already has `select: false` inside `environmentKeySchema` and is only selected explicitly in `resolveProjectByApiKey`.
  - Verified that `includedUserIds`/`excludedUserIds` are intentionally `[String]` so integrated client apps can pass arbitrary external user IDs (e.g., `user_1024`, UUIDs) rather than MongoDB ObjectIds.
  - Verified `npm run check:server` passes.
- **Changes adopted / rejected and why:** No schema changes needed for `keyHash` (already protected) or user ID lists (external IDs must remain strings); kept `AuditLog` and `FeatureFlag` indexes as-is for assessment scope.
- **Outcome:** Architecture and model security boundaries verified.

---

## Activity 2 — Feature Evaluation Engine

- **Status:** Completed
- **Task:** Ask Code0 to review `server/src/services/evaluationService.js` for edge cases in deterministic SHA-256 bucketing, precedence rules, and rollout thresholds.
- **Prompt used in Code0:** `Review server/src/services/evaluationService.js. Verify the deterministic SHA-256 bucketing (computeBucket), the evaluation precedence (flag_not_found, flag_disabled, user_excluded, user_included, percentage_rollout), and boundary handling for 0%, 1%, and 100% rollouts. Suggest any edge cases or improvements.`
- **Assistance received from Code0:**
  - Verified SHA-256 bucketing (`${environment}:${normalizedKey}:${normalizedUserId}` → `readUInt32BE(0) % 10000`) is deterministic and environment/flag-scoped.
  - Noted negligible modulo bias (`~0.00017%` across 32-bit range) — acceptable for feature flags.
  - Confirmed evaluation precedence (`flag_not_found` → `flag_disabled` → `user_excluded` → `user_included` → `percentage_rollout`) and boundary handling for `0%`, `1%`, `0.5%`, and `100%`.
  - Suggested unit test coverage and optional caching for high-throughput workloads.
- **Independent verification performed:**
  - Ran `npm run test:server` and confirmed all 14 unit tests in `server/tests/evaluationService.test.js` pass (covering 0%/1%/20%/50%/100% rollouts, 2,000-user distribution, exclusion > inclusion precedence, determinism, and invalid config rejection).
- **Changes adopted / rejected and why:** Kept `computeBucket` modulo mapping as-is (0.00017% bias is negligible for rollout percentages) and deferred in-memory caching as documented in `docs/KNOWN_LIMITATIONS.md`.
- **Outcome:** Deterministic evaluation engine verified and covered by automated unit tests.

---

## Activity 3 — API Validation and Security

- **Status:** Completed
- **Task:** Ask Code0 to inspect Zod validators (`server/src/validators/`), authentication middleware (`server/src/middleware/auth.js`, `apiKeyAuth.js`), Origin checks, and error handling.
- **Prompt used in Code0:** `Inspect server/src/middleware/auth.js, server/src/middleware/apiKeyAuth.js, and server/src/validators/. Check for any gaps in HTTP-only cookie authentication, Origin checks, API key hashing/rotation, or Zod input validation.`
- **Assistance received from Code0:**
  - Flagged that `verifyOrigin` in `server/src/middleware/auth.js` allows mutating requests without an `Origin` header (to support non-browser clients like `curl`/Supertest).
  - Noted that `getAuthCookieOptions()` in `server/src/services/authService.js` hardcodes `maxAge` to 1 day rather than deriving it from `env.JWT_EXPIRES_IN`.
  - Pointed out that `resolveProjectByApiKey` in `server/src/services/projectService.js` uses `===` instead of `hashesEqual()` for the secondary in-memory environment hash comparison.
- **Independent verification performed:**
  - Verified in `server/tests/api.integration.test.js` that unauthenticated requests to `/api/projects` and `/api/dashboard/summary` return `401 UNAUTHORIZED`, invalid credentials return `401 INVALID_CREDENTIALS`, invalid flag payloads return `400 VALIDATION_ERROR`, and rotated API keys immediately return `401 INVALID_API_KEY`.
- **Changes adopted / rejected and why:** Kept the `Origin`-omitted allowance in `verifyOrigin` so `curl` and Supertest integration tests continue to work; noted `hashesEqual()` and dynamic `JWT_EXPIRES_IN` cookie `maxAge` as straightforward hardening improvements.
- **Outcome:** Authentication, API key validation, and Zod request validation verified against integration tests.

