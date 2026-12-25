# One-time platform super-admin bootstrap

This runbook creates the first global EXAMZ.LK platform administrator. It does not create a tenant membership; platform administration is separate from tenant-level roles.

## Security properties

- The bootstrap is disabled unless `BOOTSTRAP_ADMIN_ENABLED=true` is explicitly set.
- Development bootstrap passwords must be at least 8 characters; production bootstrap passwords must be at least 16 characters. Passwords are stored only as Argon2id hashes.
- The user, credential, global role assignment, role permissions, audit record, and critical security event are written in one serializable database transaction.
- It refuses to elevate an existing ordinary user and refuses to create a second active platform super-admin.
- It never prints the password or password hash.
- The command is safe to rerun for the same already-created administrator; it does not reset that administrator's password.
- The real `.env` is ignored by Git. Never commit it or paste its contents into an issue or pull request.

## First-time setup (PowerShell)

1. Install dependencies and create your private local environment file:

   ```powershell
   npm ci
   Copy-Item .env.example .env
   ```

2. Edit `.env` and set the real database URL, distinct JWT secrets, and the bootstrap values:

   ```dotenv
   BOOTSTRAP_ADMIN_ENABLED=true
   BOOTSTRAP_ADMIN_EMAIL=your-admin-email@example.com
   BOOTSTRAP_ADMIN_NAME=EXAMZ.LK Platform Admin
   BOOTSTRAP_ADMIN_PASSWORD=use-a-unique-password-of-at-least-16-characters
   ```

   Use a password manager to generate a unique password. Do not reuse a database or JWT secret as the administrator password.

3. Apply the existing versioned database migrations:

   ```powershell
   npm run prisma:migrate:deploy
   ```

4. Create the first platform administrator:

   ```powershell
   npm run bootstrap:admin
   ```

5. Immediately disable and clear the bootstrap inputs in `.env`:

   ```dotenv
   BOOTSTRAP_ADMIN_ENABLED=false
   BOOTSTRAP_ADMIN_PASSWORD=
   ```

   Keep the admin email/name only if useful for local reference. Do not commit `.env`.

6. Sign in through the normal authentication endpoint/UI with the configured email and password. The account is created as verified and active, with the `PLATFORM_SUPER_ADMIN` global role.

## Production deployment

Inject the four `BOOTSTRAP_ADMIN_*` variables through the deployment platform's secret/environment manager for a controlled one-time release. Use a unique high-entropy password, run migrations first, execute the bootstrap command once from a trusted deployment environment, then remove the password and set the enable flag to false. Do not bake credentials into a Docker image, CI log, repository file, or deployment manifest.

## Troubleshooting

- **Bootstrap disabled:** set `BOOTSTRAP_ADMIN_ENABLED=true` only for the controlled run.
- **Invalid password:** provide at least 8 characters in development or 16 characters in production.
- **Account already exists:** the command intentionally refuses privilege escalation. Verify ownership and use an audited, separately approved admin-grant procedure.
- **Platform super-admin already initialized:** do not delete or replace the existing assignment to rerun bootstrap. Sign in with the existing admin account and manage additional administrators through a future audited platform-admin workflow.
- **Database connection/migration error:** verify `DATABASE_URL` and confirm `npm run prisma:migrate:deploy` succeeds before retrying.

The bootstrap flag is an operational gate, not a permanent account recovery mechanism.
