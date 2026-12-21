# API Reference — FeaturePilot

All endpoints return a consistent JSON envelope.

### Success Response
```json
{
  "success": true,
  "data": {}
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "A descriptive error message"
  }
}
```

---

## Health

- `GET /api/health` — Public health check.

## Authentication

Uses an HTTP-only cookie named `fp_token`.

- `POST /api/auth/login` — Body: `{ email, password }`. Sets `fp_token` cookie and returns `{ user }`. Rate-limited.
- `POST /api/auth/logout` — Clears `fp_token` cookie.
- `GET /api/auth/me` — Requires auth cookie. Returns `{ user }`.

## Dashboard

- `GET /api/dashboard/summary` — Requires auth cookie. Returns real DB-backed `{ totals, environments, projects, recentActivity }`.

## Projects (requires auth cookie)

- `GET /api/projects` — Lists all projects with flag statistics.
- `POST /api/projects` — Body: `{ name, slug?, description? }`. Returns `{ project, apiKeys }` (plaintext keys shown **once**).
- `GET /api/projects/:projectId` — Fetches a single project (safe key prefixes only).
- `PATCH /api/projects/:projectId` — Body: `{ name?, description? }`.
- `DELETE /api/projects/:projectId` — Deletes an empty project. Returns `409 PROJECT_HAS_FLAGS` if flags still exist.

## Environment API Keys (requires auth cookie)

- `POST /api/projects/:projectId/keys/:environment/rotate`
  - `:environment` must be `development`, `staging`, or `production`.
  - Immediately invalidates the previous key and returns `{ environment, prefix, rotatedAt, apiKey }` once.

## Feature Flags (requires auth cookie)

- `GET /api/projects/:projectId/flags`
  - Query params: `search`, `environment`, `enabled`, `tag`, `page`, `limit`.
- `POST /api/projects/:projectId/flags`
  - Body: `{ name, key, description?, tags?, environments? }`.
- `GET /api/projects/:projectId/flags/:flagId`
- `PATCH /api/projects/:projectId/flags/:flagId`
  - Body: `{ name?, description?, tags?, environments? }`.
  - Automatically logs specialized audit actions (`flag.rollout_updated`, `flag.targeting_updated`, or `flag.updated`).
- `DELETE /api/projects/:projectId/flags/:flagId`
  - Deletes flag while preserving audit logs.

## Audit Logs (requires auth cookie)

- `GET /api/projects/:projectId/audit-logs`
  - Query params: `action`, `entityType`, `page`, `limit`.

## Evaluation Simulator (requires auth cookie)

- `POST /api/projects/:projectId/evaluate`
  - Body: `{ environment, userId, flagKeys? }`.
  - Uses the exact same evaluation engine as the public API.

## Public Evaluation API (requires `X-FeaturePilot-Key` header)

- `POST /api/v1/evaluate`
  - Header: `X-FeaturePilot-Key: fp_prd_...`
  - Body:
    ```json
    {
      "userId": "user_1024",
      "flagKeys": ["new_dashboard", "ai_recommendations"]
    }
    ```
  - When `flagKeys` is omitted, evaluates up to 100 project flags.
  - Response:
    ```json
    {
      "success": true,
      "data": {
        "project": "commerce-app",
        "environment": "production",
        "userId": "user_1024",
        "flags": {
          "new_dashboard": { "enabled": true, "reason": "percentage_rollout" },
          "ai_recommendations": { "enabled": false, "reason": "flag_disabled" }
        }
      }
    }
    ```
  - Never returns `includedUserIds`, `excludedUserIds`, or key hashes.
