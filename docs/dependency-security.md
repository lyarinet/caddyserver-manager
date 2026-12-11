# Dependency security update

The December 2026 dependency refresh addresses the npm advisories reported for
the first Docker image. At verification time, `npm audit --package-lock-only`
reports **zero known vulnerabilities** for both projects, including development
and optional dependencies (previously 22 for the backend and 23 for the frontend).

The backend uses adm-zip 0.6.1, Axios 1.22, Express 5.3, ws 8.23.2 and SQLite 6.0.1.
SQLite 6 updates the native build toolchain; its callback-based database API is
retained. A `tar` override selects the fixed 8.1 release because SQLite and its
build dependencies otherwise retain vulnerable tar 7 constraints. Native modules
are compiled from source in Docker to validate that toolchain with the override.
The frontend moves from Vite 4 to Vite 7.3.8, retaining the compatible React plugin,
and refreshes its build dependencies. **Node.js 22.12 or newer is required** for
source installations; the Docker image provides Node 22.

The Docker workflow audits both complete lockfiles before building or publishing.
Any reported severity fails the audit. It also checks clean startup, authenticated
API access, Caddy routing, ZIP export compatibility, and an upgrade from the first
published image with existing user credentials, SQLite data and Caddy autosave.

To repeat the dependency checks from a checkout:

```sh
npm --prefix CaddyServer-backend audit --package-lock-only --audit-level=low
npm --prefix CaddyServer-frontend audit --package-lock-only --audit-level=low
```

These are npm advisory checks at a point in time, not an audit of application
logic, the base operating system or Caddy/Go dependencies. New advisories can
appear after publication. Keep the lockfiles and image updated, and back up the
persistent volumes before upgrading.
