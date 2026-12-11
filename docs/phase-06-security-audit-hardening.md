# EXAMS.LK Phase 06 — Security Audit & Hardening

Target branch: `dev`
Implementation branch: `phase-06/security-audit-hardening`
Baseline: latest synchronized `dev` / `main`.

## Audit findings

1. `RateLimitService` is hard-wired to `LocalRateLimitStore`. The environment accepts `RATE_LIMIT_STORE=redis`, but the module does not select a Redis implementation. Per-process in-memory limits are not safe as production-wide controls and the current map has no expiry cleanup.
2. Login throttling is IP-only. Add a second normalized-identity throttle and explicit tests for distributed guessing / unknown accounts.
3. AuditLog and SecurityEvent tables exist, but there is no consistent application service recording security-sensitive and tenant mutations.
4. The HTTP exception filter returns `request.url` and logs it. Query strings can contain sensitive tokens; responses/logs should use the route path and a correlation ID instead.
5. Bootstrap does not set an explicit baseline of security response headers.
6. JWT verification should pin accepted algorithm and validate issuer/audience; token issuance and verification must share the same contract.
7. Production environment validation should fail closed for weak secrets, insecure rate-limit configuration, and unsafe cookie/CORS settings.
8. LoginAttempt, SecurityEvent, AuditLog and expired token/idempotency rows need retention and bounded-index/cleanup policy.

## Workstreams

### A. Request and HTTP boundary
- Generate/validate request correlation IDs; return `X-Request-Id`.
- Add safe security headers (CSP appropriate to API, nosniff, frame denial, referrer policy, permissions policy, HSTS only behind correctly configured TLS).
- Do not include query strings, stack traces, credentials, tokens or raw request bodies in API errors/logs.
- Configure trusted proxy handling deliberately; do not trust arbitrary forwarded IP headers.

### B. Authentication and abuse prevention
- Enforce JWT HS256, issuer, audience, subject and session version.
- Rate-limit by IP and normalized identity for login/recovery/verification; avoid account enumeration.
- Ensure refresh rotation/replay, password reset and logout-all remain atomic and emit security events.
- Validate cookie flags, CSRF and CORS behavior in production.
- Bound and expire in-memory limiter buckets; implement a real shared Redis adapter before allowing Redis mode.

### C. Auditing and security events
- Central AuditService and SecurityEventService with typed event names/severity.
- Record actor, tenant, action, resource, outcome, correlation ID and allow-listed metadata.
- Audit role/permission, invitation, academic, examination, question, answer-key and session changes.
- Never log passwords, tokens, full answer keys, reset links or raw personal data.
- Audit writes for sensitive mutations should be transactionally coupled to the mutation where practical.
- Add tenant-scoped audit read APIs with explicit permission and pagination.

### D. Data and platform hardening
- Review tenant-scoped composite constraints and every service query for tenant predicates.
- Review mass assignment, DTO validation, pagination caps, file metadata/storage keys and answer-key access.
- Add database indexes for audit/security event retrieval and retention jobs.
- Add dependency and secret scanning, migration checks and security-focused CI tests.

## Implemented in this branch
- Shared rate-limit adapter abstraction with bounded local development buckets and Upstash-compatible Redis REST support; Redis failures fail closed.
- Production environment validation requires distinct 32-character JWT secrets, HTTPS Redis REST endpoint/token, and shared Redis rate limiting.
- IP and normalized-identity login throttles; IP throttles also protect registration, account verification, password recovery and password reset.
- Trusted-proxy configuration accepts an explicit Express proxy trust value; do not set a broad trust value unless every proxy hop is controlled.
- Request IDs, response security headers, safe route-only error paths and correlation-aware server error logs.
- Active role status is checked while resolving workspace permissions.
- Audit/security event service, tenant-scoped `GET /api/v1/audit-logs`, and mutation/read audit records for questions, academic entities, examinations, invitations and authentication security events.
- JWT signing and verification pin HS256 plus issuer/audience.
- Strict DTO whitelist rejects undeclared properties.

## Remaining security review items
- Audit records are currently written immediately after successful service mutations rather than inside each business transaction. Convert critical write paths to transactionally coupled audit records before high-assurance production use.
- Add retention/partitioning jobs for LoginAttempt, AuditLog, SecurityEvent, used tokens and refresh idempotency records.
- Add external delivery for account verification/reset tokens; avoid enabling development token previews outside isolated environments.
- Add independent penetration testing, dependency scanning and review of database/network/TLS deployment configuration.

## Acceptance criteria
- No production configuration can silently use per-process rate limiting.
- No secret-bearing query strings are emitted in logs or error payloads.
- JWT contract and security headers are tested.
- Failed and successful authentication, refresh replay and password reset emit security events.
- High-value tenant mutations create auditable records with correlation IDs.
- Cross-tenant access and answer-key authorization tests cover every new endpoint.
- `npm ci`, Prisma validate/generate, migration deploy, lint, unit tests, build and e2e security tests pass.

## Important remediation
The frontend repository currently tracks a root `.env` file. Remove it from version control and rotate any credentials that were ever committed. Deleting the current file does not remove secrets from Git history. Review history and use GitHub secret scanning / history remediation as appropriate.
