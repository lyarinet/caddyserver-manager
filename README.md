# 🚀 Caddy Manager - Enterprise Web Server Management

Advanced web server management interface for **Caddy Server** with modern UI, REST API, and comprehensive features based on Caddy Server best practices.

## 📋 Features

### ✅ Core Functionality
- **Server Management** - Add, configure, and monitor multiple Caddy servers
- **Domain Configuration** - Manage domain routing, SSL/TLS, and reverse proxies
- **Configuration Manager** - Create and deploy Caddy configurations
- **Health Monitoring** - Real-time system status and health checks
- **REST API** - Full-featured API for automation
- **Dashboard** - System overview and quick stats

### 🔒 Security Features (Caddy Best Practices)
- **Automatic HTTPS** - Let's Encrypt integration with auto-renewal
- **Security Headers** - X-Content-Type-Options, X-Frame-Options, CSP, etc.
- **TLS/SSL Management** - Certificate management and HTTPS enforcement
- **Authentication Support** - Built-in server authentication
- **CORS Support** - Cross-Origin Resource Sharing
- **Rate Limiting** - Request throttling and DDoS protection

### ⚡ Performance Features
- **HTTP/2 & HTTP/3** - Modern protocol support
- **Load Balancing** - Multiple upstream support with policies
- **Connection Pooling** - Efficient connection management
- **Gzip Compression** - Automatic response compression
- **Caching** - Header-based caching support
- **WebSocket Support** - Real-time bidirectional communication

### 📊 Monitoring & Logging
- **Health Checks** - Periodic endpoint health verification
- **Access Logging** - Structured JSON logging
- **Metrics** - Performance metrics and analytics
- **Admin API** - Dynamic configuration and monitoring

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm 9+
- Optional: Caddy server installed

### Installation & Startup

```bash
# Clone and setup
cd /workspaces/CaddyServer-web-ui
chmod +x start.sh

# Start all services (automatic dependency installation)
./start.sh
```

Services will be available at:
- **Frontend UI**: http://localhost:3000
- **Backend API**: http://localhost:4000
- **Caddy Admin**: http://localhost:2019

## 📡 API Endpoints

### Servers
```
GET    /api/servers           # List all servers
POST   /api/servers           # Create new server
PUT    /api/servers/:id       # Update server
DELETE /api/servers/:id       # Delete server
```

### Domains
```
GET    /api/domains           # List all domains
POST   /api/domains           # Create domain routing
PUT    /api/domains/:id       # Update domain
DELETE /api/domains/:id       # Delete domain
POST   /api/domains/:id/toggle-ssl  # Toggle SSL
```

### Configurations
```
GET    /api/configs           # List all configurations
POST   /api/configs           # Create configuration
DELETE /api/configs/:id       # Delete configuration
```

### Health & Status
```
GET    /api/health            # Health check
GET    /api/logs              # View logs
POST   /api/logs              # Create log entry
```

## 🔧 Configuration

### Caddyfile Best Practices

```caddy
# Global options
{
    admin localhost:2019
    local_certs           # Development only
    skip_install_trust    # Development only
}

# Site configuration
localhost:80 {
    # Security headers (OWASP recommended)
    header / X-Content-Type-Options "nosniff"
    header / X-Frame-Options "DENY"
    header / X-XSS-Protection "1; mode=block"
    
    # API routing
    route /api* {
        uri strip_prefix /api
        reverse_proxy localhost:4000 {
            health localhost:4000/api/health
            health_interval 10s
            transport http {
                dial_timeout 5s
                read_timeout 10s
            }
        }
    }
    
    # Frontend routing
    route / {
        reverse_proxy localhost:3000 {
            header_up X-Forwarded-Host {host}
            header_up X-Forwarded-Proto {scheme}
            header_up X-Real-IP {remote_host}
        }
    }
}
```

## 📚 Caddy Features

### 🌐 Reverse Proxy
- Route requests to multiple backends
- Load balance across upstream servers
- Health checks for automatic failover
- Connection pooling and keepalive

### 🔒 HTTPS/TLS
- Automatic certificate provisioning (Let's Encrypt)
- Self-signed certificates for development
- Certificate renewal and rotation
- HSTS headers and preload lists

### 📊 Load Balancing
Policies:
- **random_choice** - Random selection
- **least_conn** - Minimum connections
- **round_robin** - Rotational (default)
- **least_request** - Minimum requests
- **uri_hash** - Consistent based on URI

## 🔍 Monitoring

### Health Checks
```bash
# Backend health
curl http://localhost:4000/api/health

# Caddy status
curl http://localhost:2019/config
```

### Validate Configuration
```bash
# Format Caddyfile
caddy fmt Caddyfile

# Validate syntax
caddy validate
```

## 🛠️ Development

### Tech Stack
- **Frontend**: React 18, Vite, Tailwind CSS, Lucide Icons
- **Backend**: Node.js, Express, SQLite
- **Reverse Proxy**: Caddy Server

### Project Structure
```
CaddyServer-web-ui/
├── CaddyServer-backend/          # Node.js API
├── CaddyServer-frontend/         # React UI
├── Caddyfile                     # Caddy config
└── start.sh                      # Startup script
```

## 📚 Resources

- [Caddy Server Docs](https://caddyserver.com/docs/)
- [Caddyfile Syntax](https://caddyserver.com/docs/caddyfile)
- [Admin API Reference](https://caddyserver.com/docs/api)
- [Configuration Guide](https://caddyserver.com/docs/json/)

## 📄 License

ISC

---

**Built with ❤️ for Caddy Server** | Enterprise-Grade Web Server Management
