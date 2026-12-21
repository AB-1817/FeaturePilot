# Known Limitations & Future Improvements

FeaturePilot is an assessment-grade modular monolith designed for clarity, security, and explainability. It is **not** claimed to be a globally distributed production SaaS without further hardening.

## Current Limitations

1. **Single Admin Role:** Only one role (`admin`) exists, provisioned via the CLI seed script (`server/scripts/seedAdmin.js`). There is no multi-tenant workspace model, user invitation flow, or fine-grained RBAC.
2. **No Server-Side JWT Revocation List:** Logout clears the browser cookie, and tokens expire according to `JWT_EXPIRES_IN`, but an already-issued JWT remains valid until expiration if captured prior to logout.
3. **In-Memory Rate Limiting:** `express-rate-limit` stores counters in process memory. In a multi-instance deployment, a shared store (e.g. Redis) is required.
4. **No Response Caching / Edge SDK Streaming:** Every `POST /api/v1/evaluate` request reads from MongoDB. High-traffic workloads would benefit from Redis caching, ETags, or SSE/WebSocket push updates.
5. **Targeting Scale:** `includedUserIds` and `excludedUserIds` are capped at 1,000 IDs per environment per flag and evaluated in memory.
6. **Limited Rollout Granularity in UI:** The backend supports fractional percentages (0.01% precision via `[0, 9999]` buckets), while the UI slider steps by `1%`.
7. **No Automated Live E2E Suite:** Automated tests cover backend unit/integration (MongoDB Memory Server) and frontend component tests (Vitest + RTL), but not a full Playwright/Cypress browser E2E run against a live MongoDB instance.

## Future Improvements

- Multi-tenant organizations and RBAC (`owner`, `editor`, `viewer`).
- Redis-backed evaluation caching and distributed rate limiting.
- Scheduled progressive rollouts and automatic rollback webhooks.
- Segment/attribute-based targeting rules (e.g. `plan === "pro"`, `country === "IN"`).
- Official lightweight Node.js / React SDK packages with local caching.
- OpenTelemetry metrics and evaluation analytics (flag hit counts over time).
- Playwright E2E test suite in CI.
