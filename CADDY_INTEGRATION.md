# Caddy Server Integration Guide

This document details how this project implements Caddy Server best practices based on the official [Caddy Server documentation](https://caddyserver.com/docs/).

## 📚 Table of Contents
1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Caddyfile Best Practices](#caddyfile-best-practices)
4. [Security Configuration](#security-configuration)
5. [Performance Optimization](#performance-optimization)
6. [Admin API Integration](#admin-api-integration)
7. [TLS/HTTPS Management](#tlshttps-management)
8. [Load Balancing](#load-balancing)
9. [Monitoring & Logging](#monitoring--logging)
10. [Production Deployment](#production-deployment)

---

## Overview

This Caddy Manager integrates with Caddy Server to provide:
- **Web Server Management** - Manage Caddy instances and configurations
- **Reverse Proxy Control** - Dynamic domain and upstream configuration
- **TLS/HTTPS Automation** - Certificate management and auto-renewal
- **Health Monitoring** - Real-time server health checks
- **Load Balancing** - Distribute requests across multiple upstreams
- **REST API** - Programmatic control via Caddy Admin API

---

## Architecture

### Component Diagram
```
┌─────────────────────────────────────────────────────────┐
│                   Frontend (React)                      │
│  Dashboard | Servers | Domains | Configs               │
└──────────────────────┬──────────────────────────────────┘
                       │ HTTP REST API (Port 3000)
                       ▼
┌─────────────────────────────────────────────────────────┐
│              Backend (Express Node.js)                  │
│  - Domain routing configuration                         │
│  - Server management and health checks                  │
│  - Caddy Admin API proxy                                │
│  - Database (SQLite)                                    │
└──────────────┬──────────────────────────────┬───────────┘
               │                              │
               │ Admin API (Port 2019)       │ Sync API
               ▼                              │
┌──────────────────────────────────────────────▼──────────┐
│         Caddy Reverse Proxy (Port 80/443)              │
│  - HTTP/2, HTTP/3 support                              │
│  - Automatic HTTPS with Let's Encrypt                  │
│  - Load balancing and connection pooling               │
│  - Security headers and middleware                     │
└─────────────────────────────────────────────────────────┘
```

### Key Files

| File | Purpose | Key Role |
|------|---------|----------|
| `Caddyfile` | Caddy configuration | Defines sites, routes, security, TLS |
| `CaddyServer-backend/server.js` | Express API | Manages domains, health checks, Admin API proxy |
| `CaddyServer-backend/db.js` | SQLite schema | Stores servers, domains, configs |
| `CaddyServer-frontend/` | React UI | User interface for management |
| `start.sh` | Startup script | Installs dependencies, starts all services |

---

## Caddyfile Best Practices

### 1. Global Options

```caddy
{
    admin localhost:2019
    local_certs
    skip_install_trust
}
```

**Key Points:**
- `admin` - Admin API endpoint (port 2019)
- `local_certs` - Use local CA for development (not for production!)
- `skip_install_trust` - Skip trusting dev certs in OS store

**Production Override:**
```caddy
{
    admin localhost:2019
    acme_dns cloudflare
    storage file_system /var/lib/caddy
}
```

### 2. Security Headers

```caddy
header / X-Content-Type-Options "nosniff"
header / X-Frame-Options "DENY"
header / X-XSS-Protection "1; mode=block"
header / Referrer-Policy "strict-origin-when-cross-origin"
```

**Recommendation:** Add CSP for enhanced security:
```caddy
header / Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'"
```

### 3. Reverse Proxy Configuration

```caddy
route /api* {
    uri strip_prefix /api
    reverse_proxy localhost:4000 {
        health localhost:4000/api/health
        health_interval 10s
        health_timeout 5s
        transport http {
            dial_timeout 5s
            read_timeout 10s
            write_timeout 10s
            max_conns 100
        }
    }
}
```

**Key Features:**
- **Health Checks** - Verify backend is alive before proxying
- **Connection Pooling** - Efficient connection management
- **Timeouts** - Prevent hanging connections
- **URI Rewriting** - Strip /api prefix before forwarding

### 4. Frontend Routing

```caddy
route / {
    reverse_proxy localhost:3000 {
        header_up X-Forwarded-Host {host}
        header_up X-Forwarded-Proto {scheme}
        header_up X-Real-IP {remote_host}
        websocket
    }
}
```

**Key Features:**
- **Forwarded Headers** - Preserve original request info
- **Real IP Tracking** - Log actual client IP
- **WebSocket Support** - Enable real-time communication

---

## Security Configuration

### Authentication

For production, enable admin API authentication:

```bash
caddy config set admin localhost:2019 --key admin_users --value '[{"username":"admin","password":"$2a$14$..."}]'
```

### CORS Configuration

Add CORS middleware for API:
```caddy
@api {
    path /api/*
}

route @api {
    header {
        Access-Control-Allow-Origin "https://example.com"
        Access-Control-Allow-Methods "GET, POST, PUT, DELETE"
        Access-Control-Allow-Headers "Content-Type"
    }
    reverse_proxy localhost:4000
}
```

### TLS/SSL Best Practices

1. **Automatic HTTPS**
```caddy
example.com {
    reverse_proxy localhost:8080
}
```
Caddy automatically provisions Let's Encrypt certificates.

2. **Self-Signed Certs (Development)**
```caddy
{
    local_certs
}
localhost:443 {
    reverse_proxy localhost:8080
}
```

3. **Internal CA (Private Networks)**
```caddy
{
    acme {
        email admin@example.com
    }
}
```

---

## Performance Optimization

### Connection Pooling

```caddy
reverse_proxy localhost:4000 {
    transport http {
        max_conns 100        # Maximum concurrent connections
        max_per_host 10      # Per-upstream limit
        idle_timeout 5s      # Keep-alive timeout
    }
}
```

### HTTP/2 & HTTP/3

Automatically enabled by Caddy. Benefits:
- **Multiplexing** - Multiple streams over single connection
- **Server Push** - Proactive resource delivery
- **Header Compression** - HPACK/QPACK algorithms
- **Connection Reuse** - Reduced handshake overhead

### Compression

```caddy
encode gzip {
    prefer-deflate
    minimum_length 1024  # Only compress if benefit > overhead
}
```

### Caching

```caddy
@cacheable {
    path /assets/*
}

route @cacheable {
    header Cache-Control "public, max-age=31536000, immutable"
    file_server {
        root /var/www/html
    }
}
```

---

## Admin API Integration

### Available Endpoints

1. **Version Info**
```bash
GET /api/caddy/version
```

2. **Metrics**
```bash
GET /api/caddy/metrics
```
Returns Prometheus-format metrics:
- `caddy_http_requests_total` - Total HTTP requests
- `caddy_http_connections_total` - Total connections

3. **Configuration**
```bash
GET /api/caddy/config/full
```

4. **Certificates**
```bash
GET /api/caddy/certificates
```

5. **TLS Policies**
```bash
GET /api/caddy/tls/automation
POST /api/caddy/tls/automation
```

6. **Routes**
```bash
GET /api/caddy/routes
POST /api/caddy/routes
```

7. **Plugins/Modules**
```bash
GET /api/caddy/plugins
```

---

## TLS/HTTPS Management

### Automatic Certificate Provisioning

```caddy
{
    storage file_system /var/lib/caddy
    acme_dns cloudflare {
        api_token YOUR_TOKEN
    }
}

example.com www.example.com {
    reverse_proxy localhost:8080
}
```

### Certificate Renewal

Caddy automatically renews certificates 30 days before expiration:
- No manual intervention needed
- Graceful reload, zero downtime
- Email notifications available

### Self-Signed Certificates

For internal/development:
```caddy
{
    local_certs
}

internal.example.local {
    tls internal
    reverse_proxy localhost:8080
}
```

---

## Load Balancing

### Policies

Caddy supports multiple load balancing policies:

| Policy | Use Case |
|--------|----------|
| `random_choice` | Simple distribution |
| `least_conn` | Minimize connections (recommended) |
| `least_request` | Balance request count |
| `round_robin` | Simple rotation (default) |
| `uri_hash` | Session persistence |
| `header` | Hash based on header value |

### Configuration

```caddy
reverse_proxy localhost:8001 localhost:8002 localhost:8003 {
    policy least_conn
    transport http {
        dial_timeout 10s
    }
}
```

### Health Checks

```caddy
reverse_proxy localhost:8001 localhost:8002 {
    health /health
    health_interval 10s
    health_timeout 5s
    health_status 200 201
    unhealthy_status 500 503
    unhealthy_latency 100ms
}
```

---

## Monitoring & Logging

### Structured JSON Logging

```caddy
{
    admin localhost:2019
    log {
        level INFO
        format json
        output file /var/log/caddy/access.log {
            roll_size 100mb
            roll_keep 10
        }
    }
}
```

### Log Fields

```json
{
    "ts": 1234567890.123,
    "level": "info",
    "logger": "http.log.access.log0",
    "msg": "handled request",
    "request": {
        "method": "GET",
        "uri": "/api/servers",
        "host": "localhost:3000",
        "proto": "HTTP/1.1"
    },
    "duration": 0.012345,
    "status": 200,
    "bytes_read": 0,
    "bytes_written": 1234
}
```

### Monitoring Endpoints

Via our API:
```bash
# Health check
GET /api/health
GET /api/caddy/health

# Metrics
GET /api/caddy/metrics

# Logs config
GET /api/caddy/logs
```

---

## Production Deployment

### Production Caddyfile

```caddy
{
    admin localhost:2019
    acme_dns cloudflare
    storage file_system /var/lib/caddy
    log {
        output file /var/log/caddy/access.log
        format json
    }
}

example.com www.example.com {
    encode gzip {
        minimum_length 1024
    }
    
    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains"
        X-Content-Type-Options "nosniff"
        X-Frame-Options "DENY"
        Content-Security-Policy "default-src 'self'"
    }
    
    route /api* {
        uri strip_prefix /api
        reverse_proxy api.internal:4000 {
            health /api/health
            health_interval 10s
            transport http {
                dial_timeout 5s
                max_conns 100
            }
        }
    }
    
    route / {
        reverse_proxy web.internal:3000 {
            header_up X-Forwarded-For {remote_host}
            websocket
        }
    }
}
```

### Deployment Checklist

- [ ] Install Caddy via package manager or binary
- [ ] Update DNS records to point to Caddy server
- [ ] Configure firewall (allow 80, 443)
- [ ] Create Caddyfile with your domains
- [ ] Configure storage directory (`/var/lib/caddy`)
- [ ] Set up logging (`/var/log/caddy`)
- [ ] Configure DNS API credentials (if using DNS validation)
- [ ] Start Caddy service
- [ ] Verify HTTPS with `curl -I https://example.com`
- [ ] Enable Caddy auto-start in systemd

### Systemd Service

```ini
[Unit]
Description=Caddy
Documentation=https://caddyserver.com/docs/
After=network-online.target
Wants=network-online.target

[Service]
User=caddy
Group=caddy
ExecStart=/usr/bin/caddy run --config /etc/caddy/Caddyfile
ExecReload=/usr/bin/caddy reload --config /etc/caddy/Caddyfile
TimeoutStopSec=5s
LimitNOFILE=1048576
LimitNPROC=512
PrivateTmp=yes
ProtectSystem=full
NoNewPrivileges=yes

[Install]
WantedBy=multi-user.target
```

---

## Advanced Features

### Module System

Caddy's extensible module system provides:

**HTTP Handlers:**
- `reverse_proxy` - Load balance and proxy requests
- `file_server` - Serve static files
- `rewrite` - Modify request URI
- `header` - Modify request/response headers
- `encode` - Compress responses
- `templates` - Render dynamic templates

**Matchers:**
- `host` - Match by Host header
- `path` - Match by request path
- `method` - Match by HTTP method
- `query` - Match by query string
- `header` - Match by header value

**TLS Issuers:**
- `acme` - Let's Encrypt (ACME protocol)
- `internal` - Self-signed certificates

### Custom Plugins

Extend Caddy with custom modules:
```bash
xcaddy build v2.7.4 \
    github.com/caddyserver/caddy-plugins/..
```

---

## Troubleshooting

### Common Issues

| Issue | Cause | Solution |
|-------|-------|----------|
| Port 80/443 in use | Another service | Check `lsof -i :80` |
| Certificate not issued | DNS propagation delay | Wait 5+ minutes |
| 502 Bad Gateway | Backend offline | Check `curl http://localhost:4000` |
| Admin API 401 | Authentication required | Check admin user config |
| High latency | Connection pool exhausted | Increase `max_conns` |

### Debug Mode

```bash
# Verbose logging
caddy run --config Caddyfile --debug

# Format Caddyfile
caddy fmt Caddyfile

# Validate syntax
caddy validate
```

---

## References

- [Caddy Server Official Docs](https://caddyserver.com/docs/)
- [Caddyfile Syntax Reference](https://caddyserver.com/docs/caddyfile)
- [Admin API Guide](https://caddyserver.com/docs/api)
- [JSON Configuration Format](https://caddyserver.com/docs/json/)
- [Using TLS](https://caddyserver.com/docs/caddyfile/directives/tls)
- [Reverse Proxy Handler](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)
- [HTTP/2 and HTTP/3](https://caddyserver.com/docs/automatic-https)

---

**Last Updated:** 2024
**Caddy Version:** 2.7.4+
