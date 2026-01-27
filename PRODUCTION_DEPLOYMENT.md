# Production Deployment Guide

Complete guide for deploying Caddy Manager in a production environment.

## Table of Contents

1. [Pre-Deployment Checklist](#pre-deployment-checklist)
2. [Server Requirements](#server-requirements)
3. [Installation](#installation)
4. [Configuration](#configuration)
5. [Security Hardening](#security-hardening)
6. [Monitoring & Logging](#monitoring--logging)
7. [Backup & Recovery](#backup--recovery)
8. [Scaling](#scaling)
9. [Troubleshooting](#troubleshooting)

---

## Pre-Deployment Checklist

- [ ] Domain name registered and DNS configured
- [ ] SSL certificate procurement plan (Let's Encrypt recommended)
- [ ] Firewall rules defined (ports 80, 443)
- [ ] Database backup strategy in place
- [ ] Monitoring and alerting configured
- [ ] Log aggregation setup (optional but recommended)
- [ ] Team access and permissions defined
- [ ] Disaster recovery plan documented
- [ ] Load balancing strategy defined (if multi-server)
- [ ] Performance testing completed

---

## Server Requirements

### Minimum Specifications

| Component | Requirement |
|-----------|------------|
| CPU | 2 cores |
| RAM | 2GB |
| Storage | 50GB SSD |
| Network | 1Gbps |
| OS | Linux (Ubuntu 20.04+ or RHEL 8+) |

### Recommended Specifications

| Component | Recommendation |
|-----------|---|
| CPU | 4+ cores |
| RAM | 8GB+ |
| Storage | 100GB+ SSD with backup |
| Network | 10Gbps |
| OS | Ubuntu 22.04 LTS or RHEL 9 |

---

## Installation

### 1. System Preparation

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install dependencies
sudo apt install -y git curl wget build-essential

# Create application user
sudo useradd -r -s /bin/bash caddy-app
```

### 2. Install Node.js

```bash
# Install Node.js 20 LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Verify installation
node --version && npm --version
```

### 3. Install Caddy

```bash
# Add Caddy repository
echo "deb [trusted=yes] https://apt.fury.io/caddy/ /" | sudo tee -a /etc/apt/sources.list.d/caddy-fury.list

# Install Caddy
sudo apt update
sudo apt install -y caddy

# Verify installation
caddy version
```

### 4. Application Setup

```bash
# Create application directory
sudo mkdir -p /opt/caddy-manager
sudo chown caddy-app:caddy-app /opt/caddy-manager
cd /opt/caddy-manager

# Clone repository
sudo -u caddy-app git clone https://github.com/yourusername/CaddyServer-web-ui.git .

# Install dependencies
sudo -u caddy-app npm ci --production

# Create .env file
sudo -u caddy-app cp .env.example .env
sudo -u caddy-app nano .env

# Build frontend
cd CaddyServer-frontend
sudo -u caddy-app npm ci --production
sudo -u caddy-app npm run build
cd ..
```

### 5. Database Setup

```bash
# Initialize database
cd CaddyServer-backend
sudo -u caddy-app npm run seed
cd ..

# Backup database
sudo -u caddy-app cp database.sqlite database.sqlite.backup
```

---

## Configuration

### 1. Environment Variables

Create `/opt/caddy-manager/.env`:

```bash
# Backend
PORT=4000
CADDY_ADMIN_API=http://localhost:2019
NODE_ENV=production

# Database
DATABASE_PATH=/opt/caddy-manager/database.sqlite

# Logging
LOG_LEVEL=info
LOG_FORMAT=json

# Security
ENABLE_AUTH=true
JWT_SECRET=your-secret-key-here
API_KEY_REQUIRED=true
```

### 2. Production Caddyfile

Create `/etc/caddy/Caddyfile`:

```caddy
{
    admin localhost:2019
    acme_dns cloudflare {
        api_token YOUR_CLOUDFLARE_API_TOKEN
    }
    storage file_system /var/lib/caddy
    log {
        output file /var/log/caddy/access.log {
            roll_size 100mb
            roll_keep 10
            roll_compress
        }
        format json
    }
}

# Production domain
api.example.com {
    encode gzip {
        minimum_length 1024
    }
    
    # Security headers
    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains; preload"
        X-Content-Type-Options "nosniff"
        X-Frame-Options "DENY"
        X-XSS-Protection "1; mode=block"
        Referrer-Policy "strict-origin-when-cross-origin"
        Permissions-Policy "geolocation=(), microphone=(), camera=()"
    }
    
    # API backend
    route /api* {
        uri strip_prefix /api
        reverse_proxy api-backend:4000 {
            health /api/health
            health_interval 10s
            health_timeout 5s
            transport http {
                dial_timeout 10s
                read_timeout 30s
                write_timeout 30s
                max_conns 100
            }
        }
    }
    
    # Frontend
    route / {
        reverse_proxy web-frontend:3000 {
            header_up X-Forwarded-For {remote_host}
            header_up X-Forwarded-Proto {scheme}
            header_up X-Forwarded-Host {host}
            websocket
        }
    }
}

# Redirect from non-API domain
example.com www.example.com {
    redir https://api.example.com
}
```

### 3. Systemd Service Files

Create `/etc/systemd/system/caddy-manager.service`:

```ini
[Unit]
Description=Caddy Manager Backend
Documentation=https://caddyserver.com/docs/
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=caddy-app
Group=caddy-app
WorkingDirectory=/opt/caddy-manager/CaddyServer-backend
ExecStart=/usr/bin/node server.js
ExecReload=/bin/kill -HUP $MAINPID
KillMode=process
KillSignal=SIGTERM
TimeoutStopSec=30s
Restart=on-failure
RestartSec=5s
StandardOutput=journal
StandardError=journal

# Security
PrivateTmp=yes
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
ReadWritePaths=/opt/caddy-manager

[Install]
WantedBy=multi-user.target
```

Create `/etc/systemd/system/caddy.service` (systemd-managed):

```ini
[Unit]
Description=Caddy
Documentation=https://caddyserver.com/docs/
After=network-online.target
Wants=network-online.target

[Service]
Type=notify
User=caddy
Group=caddy
ProtectSystem=full
ProtectHome=yes
NoNewPrivileges=yes
PrivateTmp=yes
PrivateDevices=yes
SecureBits=keep-caps
AmbientCapabilities=CAP_NET_BIND_SERVICE
ExecStart=/usr/bin/caddy run --config /etc/caddy/Caddyfile
ExecReload=/usr/bin/caddy reload --config /etc/caddy/Caddyfile
Restart=on-abnormal
RestartSec=5s
Type=notify

[Install]
WantedBy=multi-user.target
```

### 4. Enable Services

```bash
# Reload systemd
sudo systemctl daemon-reload

# Enable services
sudo systemctl enable caddy caddy-manager

# Start services
sudo systemctl start caddy caddy-manager

# Check status
sudo systemctl status caddy caddy-manager
```

---

## Security Hardening

### 1. Firewall Configuration

```bash
# UFW (Ubuntu)
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable

# Fail2ban (brute force protection)
sudo apt install -y fail2ban
sudo systemctl enable fail2ban
```

### 2. SSL/TLS Configuration

```bash
# Let's Encrypt auto-renewal
sudo systemctl enable certbot.timer
sudo systemctl start certbot.timer

# Test renewal
sudo certbot renew --dry-run
```

### 3. API Authentication

```bash
# Generate JWT secret
openssl rand -base64 32

# Update .env
ENABLE_AUTH=true
JWT_SECRET=your-generated-secret
```

### 4. Rate Limiting

Add to Caddyfile:

```caddy
route /api* {
    rate_limit {
        zone dynamic {
            key {http.request.remote}
            window 1m
            max_requests 100
        }
    }
    ...
}
```

### 5. CORS Configuration

Add to Caddyfile:

```caddy
header @api {
    Access-Control-Allow-Origin "https://example.com"
    Access-Control-Allow-Methods "GET, POST, PUT, DELETE"
    Access-Control-Allow-Headers "Content-Type, Authorization"
    Access-Control-Allow-Credentials "true"
}
```

### 6. Admin API Protection

```bash
# Restrict admin API to localhost only
# In Caddyfile:
:2019 {
    bind 127.0.0.1
    # or behind a firewall rule
}
```

---

## Monitoring & Logging

### 1. Prometheus Metrics

```bash
# Install Prometheus
sudo apt install -y prometheus

# Configure /etc/prometheus/prometheus.yml
global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'caddy'
    static_configs:
      - targets: ['localhost:2019']
```

### 2. Structured Logging

Caddy outputs JSON logs to `/var/log/caddy/access.log`.

Parse with:
```bash
# View logs
tail -f /var/log/caddy/access.log | jq

# Filter by status code
tail -f /var/log/caddy/access.log | jq 'select(.status >= 500)'
```

### 3. Log Aggregation

Send logs to ELK Stack, Datadog, or CloudWatch:

```caddy
log {
    output file /var/log/caddy/access.log
    output syslog localhost:514
}
```

### 4. Health Checks

```bash
# Monitor backend health
curl -s http://localhost:4000/api/health | jq

# Monitor Caddy health
curl -s http://localhost:2019/config | jq

# Monitor system
watch -n 5 'curl -s http://localhost:4000/api/health | jq'
```

---

## Backup & Recovery

### 1. Backup Strategy

```bash
#!/bin/bash
# /opt/caddy-manager/backup.sh

BACKUP_DIR="/backup/caddy-manager"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

# Create backup directory
mkdir -p "$BACKUP_DIR"

# Backup database
cp /opt/caddy-manager/database.sqlite "$BACKUP_DIR/database_$TIMESTAMP.sqlite"

# Backup configuration
cp /etc/caddy/Caddyfile "$BACKUP_DIR/Caddyfile_$TIMESTAMP"

# Backup certificates
cp -r /var/lib/caddy "$BACKUP_DIR/certs_$TIMESTAMP"

# Compress
tar -czf "$BACKUP_DIR/backup_$TIMESTAMP.tar.gz" \
    -C "$BACKUP_DIR" \
    "database_$TIMESTAMP.sqlite" \
    "Caddyfile_$TIMESTAMP" \
    "certs_$TIMESTAMP"

# Keep only last 30 days
find "$BACKUP_DIR" -name "*.tar.gz" -mtime +30 -delete
```

### 2. Automated Backups

Add to crontab:

```bash
# Backup every day at 2 AM
0 2 * * * /opt/caddy-manager/backup.sh

# Backup to S3
0 3 * * * aws s3 sync /backup/caddy-manager s3://my-backup-bucket/caddy-manager/
```

### 3. Recovery Procedure

```bash
# Stop services
sudo systemctl stop caddy-manager caddy

# Restore database
sudo -u caddy-app cp database_backup.sqlite /opt/caddy-manager/database.sqlite

# Restore Caddyfile
sudo cp Caddyfile_backup /etc/caddy/Caddyfile

# Restore certificates
sudo cp -r certs_backup/* /var/lib/caddy/

# Restart services
sudo systemctl start caddy caddy-manager

# Verify
sudo systemctl status caddy caddy-manager
```

---

## Scaling

### 1. Multi-Server Load Balancing

```caddy
# Load balance across multiple API servers
route /api* {
    uri strip_prefix /api
    reverse_proxy api-1:4000 api-2:4000 api-3:4000 {
        policy least_conn
        health /api/health
        health_interval 10s
    }
}
```

### 2. Database Replication

For production, consider:
- PostgreSQL with replication
- MySQL with master-slave setup
- SQLite with external sync tool

### 3. Horizontal Scaling

```bash
# Run multiple instances
for i in {1..3}; do
    PORT=$((4000 + i - 1)) npm start &
done
```

### 4. Container Deployment

`Dockerfile`:
```dockerfile
FROM node:20-alpine

WORKDIR /app
COPY . .

RUN npm ci --production
RUN cd CaddyServer-frontend && npm ci --production && npm run build

EXPOSE 4000

CMD ["node", "CaddyServer-backend/server.js"]
```

Deploy with Docker Compose:
```yaml
version: '3.8'

services:
  caddy:
    image: caddy:latest
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile
      - /var/lib/caddy:/data/caddy
    ports:
      - "80:80"
      - "443:443"
      - "2019:2019"

  api:
    build: .
    environment:
      - PORT=4000
      - CADDY_ADMIN_API=http://caddy:2019
    ports:
      - "4000:4000"
    depends_on:
      - caddy
```

---

## Troubleshooting

### Issue: Caddy fails to start

```bash
# Check logs
sudo journalctl -u caddy -n 50

# Validate Caddyfile
caddy validate

# Format Caddyfile
caddy fmt Caddyfile
```

### Issue: Backend not responding

```bash
# Check backend service
sudo systemctl status caddy-manager

# Check process
ps aux | grep "node server.js"

# Check port
netstat -tulpn | grep 4000

# Test endpoint
curl -v http://localhost:4000/api/health
```

### Issue: Certificate issues

```bash
# Check Caddy logs
tail -f /var/log/caddy/access.log

# Check admin API
curl http://localhost:2019/config/apps/tls | jq

# Manually request certificate
sudo caddy reload --config /etc/caddy/Caddyfile
```

### Issue: High memory usage

```bash
# Monitor memory
watch -n 1 'free -h'

# Check Node.js process
node --max-old-space-size=4096 CaddyServer-backend/server.js

# Profile with clinic.js
npm install -g clinic
clinic doctor -- node CaddyServer-backend/server.js
```

### Issue: Performance degradation

```bash
# Check Caddy metrics
curl http://localhost:2019/metrics

# Monitor system resources
vmstat 1 5
iostat -x 1 5

# Check slow queries
sqlite3 database.sqlite ".eqtrace on"
```

---

## Maintenance

### Regular Tasks

- [ ] Check Caddy version and update if needed
- [ ] Review and archive logs
- [ ] Validate backup integrity
- [ ] Test disaster recovery procedure
- [ ] Review security logs
- [ ] Update SSL certificates before expiry
- [ ] Monitor disk space
- [ ] Review system performance metrics

### Monthly Tasks

- [ ] Security audit
- [ ] Dependency updates
- [ ] Database optimization (VACUUM, ANALYZE)
- [ ] Capacity planning review

### Yearly Tasks

- [ ] Major version upgrades
- [ ] Security penetration testing
- [ ] Disaster recovery drill
- [ ] Architecture review

---

## Support & Resources

- [Caddy Documentation](https://caddyserver.com/docs/)
- [Node.js Best Practices](https://nodejs.org/en/docs/guides/)
- [Ubuntu Server Guide](https://ubuntu.com/server/docs)
- [OWASP Security Headers](https://owasp.org/www-project-secure-headers/)

---

**Version:** 1.0.0  
**Last Updated:** 2024  
**Caddy Version:** 2.7.4+
