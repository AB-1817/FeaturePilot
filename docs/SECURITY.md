# Security — FeaturePilot

## Implemented Controls

1. **Password Hashing:** Administrator passwords are hashed with `bcryptjs` (salt rounds: 12). `passwordHash` uses `select: false` in Mongoose and is omitted from all API responses.
2. **HTTP-Only JWT Cookies:** Sessions are stored in an HTTP-only cookie (`fp_token`). Tokens are never returned in JSON bodies or stored in `localStorage`.
3. **Production Cookie Options:** `secure` defaults to `true` when `NODE_ENV=production` (overridable via `COOKIE_SECURE`), and `sameSite` defaults to `lax`.
4. **Cross-Site Request Protection:** Cookie-authenticated mutating requests validate the `Origin` header against `CLIENT_ORIGIN` in addition to `SameSite` cookie attributes.
5. **Security Headers & CORS:** Configured with `helmet()`, `app.disable('x-powered-by')`, and explicit `cors()` origin allowlisting with `credentials: true`.
6. **Input Validation:** Every mutating and parameterized endpoint validates `params`, `query`, and `body` with Zod schemas. Request bodies are capped at `100kb`.
7. **Rate Limiting:** `express-rate-limit` protects `/api/auth/login` against brute-force attempts and `/api/v1/evaluate` against excessive request bursts.
8. **Safe API Key Storage & Rotation:**
   - Environment keys are generated using `crypto.randomBytes(24)`.
   - Only SHA-256 hex digests (`keyHash`) are stored in MongoDB.
   - Plaintext keys are returned **only once** at project creation or rotation.
   - Rotation immediately replaces the stored hash, invalidating the old key.
9. **Audit Log Redaction:** `auditService.js` recursively redacts keys such as `password`, `passwordHash`, `plainKey`, `apiKey`, `keyHash`, `token`, `jwt`, `secret`, `authorization`, and `cookie`.
10. **Safe MongoDB Query Handling:** Mongoose `strictQuery` is enabled, search terms are regex-escaped with `escapeRegex()`, and ObjectIds are validated prior to querying.
11. **Evaluation Data Minimization:** `POST /api/v1/evaluate` never returns targeting lists (`includedUserIds`, `excludedUserIds`) or project secrets.

## Security Limitations of Public Evaluation Keys

- Environment API keys sent via `X-FeaturePilot-Key` are intended for **server-to-server** or trusted backend SDK evaluation.
- If an API key is embedded in a public frontend bundle or mobile app, end users can extract it and query feature states for that environment.
- **Never** treat a feature flag decision as an authorization boundary. Always enforce permissions and billing checks on the server.
- If a key is suspected compromised, rotate it immediately from the **API Keys** page.
