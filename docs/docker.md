# Docker installation

One image contains the React dashboard, Node API and Caddy with Layer4.
It runs as UID/GID 1000, without systemd, privileged mode or the Docker socket.
Supported image platforms: Linux amd64 and arm64.

## Quick start (prebuilt image)

Download `compose.yaml` and `.env.example` from the same release into an empty
directory. Docker Engine with Docker Compose v2 is required; Node and Go are not.

```sh
cp .env.example .env
chmod 600 .env
openssl rand -hex 32  # copy the result into JWT_SECRET
```

Edit `.env`: set `JWT_SECRET` (32+ characters) and your own `ADMIN_PASSWORD`
(12+ characters). Keep secrets out of Git. Quote values containing `$` with single
quotes in `.env` to prevent Compose interpolation.

```sh
docker compose pull
docker compose up -d --wait
```

Open <http://localhost:8080> and log in with `ADMIN_USERNAME` (default `admin`)
and the password you chose. For a remote server, use an SSH tunnel:

```sh
ssh -L 8080:127.0.0.1:8080 user@your-server
```

Only the first launch of an empty database creates this account. Subsequent
starts preserve users and changed passwords; editing `ADMIN_PASSWORD` does not
reset an existing account. Keep the bootstrap variables present for Compose.
The upstream sample database and predefined accounts are excluded from the image.

The dashboard binds to host loopback by default. To use your own HTTPS reverse
proxy on a shared Docker network, proxy to `caddy-manager:4000` and support
WebSocket upgrades on `/terminal`. Publish remotely only with appropriate HTTPS
and access controls. Do not expose Caddy's administration port 2019.

## Ports and persistence

| Container port | Purpose | Default host binding |
| --- | --- | --- |
| 4000/tcp | Dashboard, API and terminal | 127.0.0.1:8080 |
| 80/tcp | Managed HTTP sites, ACME HTTP challenge | 0.0.0.0:80 |
| 443/tcp + udp | Managed HTTPS sites and HTTP/3 | 0.0.0.0:443 |
| 2019/tcp | Internal Caddy administration | Never published |

| Volume | Contents |
| --- | --- |
| `/data` | SQLite users/settings/domains, Caddy certificates and saved Caddyfile |
| `/config` | Caddy autosaved JSON configuration |
| `/srv` | Static sites (select a path under `/srv` in the UI) |

Named volumes work without host ownership setup. For bind mounts, create writable
directories owned by UID/GID 1000. Change host ports with `HTTP_PORT`, `HTTPS_PORT`
and `DASHBOARD_PORT`; public automatic HTTPS normally requires ports 80/443 to
reach this container. Add explicit Compose port mappings for TCP/UDP streams.
Port 4000 and 2019 are reserved for the manager and Caddy administration.

When proxying another container, join its Docker network and use its service name
and internal port, e.g. `my-app:3000`. `localhost` points to this container. The
upstream PHP template expects `/run/php/php-fpm.sock`; PHP requires a separate
runtime with that socket and matching site paths mounted into this container.
This image is for a
new, container-managed Caddy instance; it does not adopt an existing host Caddy.

Caddy resumes its saved JSON on restart. Domain Matrix changes and the Reload
button regenerate the managed configuration from SQLite; keep manual JSON changes
in mind before using those features. Do not mount a host Caddy configuration into
this image expecting it to be merged automatically.

## Updates, logs and backups

```sh
docker compose logs -f --tail=100
docker compose ps
docker compose pull
docker compose up -d --wait
```

Pin `CADDY_MANAGER_IMAGE` to a version tag or digest for controlled updates.
`latest` tracks successful builds of the default branch. Version tags such as
`v2.0.5` publish image tags `2.0.5` and `2.0`; every publication also has a `sha-…` tag.
Before updating, stop the stack and back up **all three volumes together** (including
SQLite and certificates). Start it again after the backup. Restore the complete
backup and the previous image to roll back. `docker compose down` keeps volumes;
`docker compose down -v` permanently deletes them.

The health check verifies SQLite, the manager and Caddy's Admin API. If either
process exits, the supervisor stops the container and the Compose restart policy
restarts it. Docker marks failed health checks unhealthy; Docker Compose alone
does not automatically restart a live but unhealthy container.

The terminal is disabled by default. Set `TERMINAL_ENABLED=true` to allow a logged-in
administrator to open a shell **inside the container**. Docker lifecycle and
in-place module installation actions return an explanatory error in this mode;
use Compose and rebuild the image instead.

## Build locally and add DNS modules

```sh
git clone https://github.com/cbmathieu/caddyserver-manager.git
cd caddyserver-manager
cp .env.example .env
# Set the secrets, then build:
docker build -t caddy-manager:local .
CADDY_MANAGER_IMAGE=caddy-manager:local docker compose up -d --wait
```

The standard image includes Layer4 and Caddy's standard modules. DNS-01 providers
require a custom build; pass pinned modules for the providers you use:

```sh
docker build --build-arg 'CADDY_EXTRA_MODULES=--with github.com/caddy-dns/cloudflare@YOUR_PINNED_VERSION' \
  -t caddy-manager:local .
```

Run `docker compose exec caddy-manager caddy list-modules` to check availability.
Image builds use npm lockfiles and compile SQLite/node-pty for each target platform.

## Maintainers: image publication

The [dependency security update](dependency-security.md) documents the corrected
npm dependencies, required Node version and upgrade checks. Both complete npm
lockfiles must pass the audit job before an image can be built or published.

`.github/workflows/docker.yml` builds and runs a real container smoke test for
pull requests. It checks login, refusal of anonymous terminal access, routing and
password/database/configuration persistence after restart. Successful pushes to
`main`, version tags and manual runs publish amd64/arm64 images to
`ghcr.io/<owner>/<repository>` using `GITHUB_TOKEN` with `packages: write`.
No Docker Hub credentials are required. On a new fork, enable GitHub Actions
and, after the first publication, set the GHCR package visibility to **Public**
to allow anonymous pulls. Adjust the image name in `.env.example` and Compose if
you fork this repository under another name. See
[GitHub's container publication guide](https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images).

The legacy SSH deployment workflow is opt-in through the repository Actions
variable `ENABLE_SSH_DEPLOY=true`; leave it unset for Docker-only installations.

The container uses Caddy's API autosave/resume mechanism; see
[Caddy's service documentation](https://caddyserver.com/docs/running).
