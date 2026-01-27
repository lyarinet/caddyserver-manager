# Caddy Manager - Quick Start Guide

Get Caddy Manager running in minutes with automatic setup.

## ⚡ 30-Second Setup

```bash
# Clone and start
cd CaddyServer-web-ui
chmod +x start.sh
./start.sh

# Access
# Frontend: http://localhost:3000
# Backend API: http://localhost:4000
# Caddy Admin: http://localhost:2019
```

## 📋 Requirements

- **Node.js** 18+ (auto-installed via start.sh)
- **npm** 9+ (auto-installed with Node.js)
- **Caddy** (auto-installed via start.sh)
- **Linux/macOS/WSL2** (4GB RAM minimum, 2GB free disk)

## 🎯 What Gets Installed

The `start.sh` script automatically:

1. **Checks for Node.js** - Installs Node.js 20 LTS if missing
2. **Installs Caddy** - Downloads latest Caddy binary
3. **Installs npm dependencies** - Frontend and backend packages
4. **Seeds database** - Initializes SQLite with sample data
5. **Starts all services:**
   - **Frontend** on port 3000 (React app)
   - **Backend** on port 4000 (Express API)
   - **Caddy** on port 80/443 (reverse proxy)
   - **Admin API** on port 2019 (Caddy management)

## 🚀 First Steps After Startup

### 1. Access the Dashboard
Open your browser:
```
http://localhost:3000
```

You'll see:
- Real-time system statistics
- Caddy status indicator
- Quick start guide
- Feature overview
- Available API endpoints

### 2. Add a Server

1. Click **Servers** tab
2. Fill in server details:
   - Name: "My Caddy Instance"
   - API URL: `http://localhost`
   - API Port: `2019`
3. Click **Add Server**

### 3. Create a Domain Routing

1. Click **Domains** tab
2. Fill in domain details:
   - Host: `localhost` (or your domain)
   - Upstream: `http://localhost:8080` (your backend service)
   - Enable SSL (optional, for production)
3. Click **Add Domain**

Caddy will automatically proxy traffic!

### 4. View Configuration

1. Click **Configs** tab
2. See all Caddy configurations
3. Create a new configuration or manage existing ones

## 📡 API Examples

### Get System Health
```bash
curl http://localhost:4000/api/health
# Response: { "status": "ok", "timestamp": "..." }
```

### List Servers
```bash
curl http://localhost:4000/api/servers
# Response: [ { "id": "1", "name": "...", ... } ]
```

### Create Domain
```bash
curl -X POST http://localhost:4000/api/domains \
  -H "Content-Type: application/json" \
  -d '{
    "host": "example.local",
    "upstream": "http://localhost:8080",
    "ssl": false
  }'
```

### Check Caddy Status
```bash
curl http://localhost:2019/config
```

### Get Metrics
```bash
curl http://localhost:4000/api/caddy/metrics | jq
```

## 🔧 Configuration Files

### .env (Backend)
```bash
PORT=4000
CADDY_ADMIN_API=http://localhost:2019
NODE_ENV=development
```

### Caddyfile (Reverse Proxy)
Main Caddy configuration located at `/workspaces/CaddyServer-web-ui/Caddyfile`

Key sections:
- **Global options** - Admin API, local certs, logging
- **Development site** - localhost:80 reverse proxy
- **Security headers** - OWASP recommendations
- **Health checks** - Backend monitoring

### Database
SQLite database at `CaddyServer-backend/database.sqlite`

Tables:
- `servers` - Managed Caddy instances
- `domains` - Domain routing configurations
- `configs` - Caddy configurations
- `logs` - Action logs

## 📚 Common Tasks

### View Logs
```bash
# Tail application logs
tail -f /tmp/caddy-manager.log

# View Caddy logs
tail -f /var/log/caddy/access.log
```

### Format Caddyfile
```bash
caddy fmt Caddyfile
```

### Validate Configuration
```bash
caddy validate
```

### Reload Caddy
```bash
caddy reload
```

### Stop Services
```bash
# Kill all services
pkill -f "node server.js"
pkill -f "caddy"
```

### Reset Database
```bash
cd CaddyServer-backend
rm database.sqlite
npm run seed
```

## 🔍 Troubleshooting

### Port already in use
```bash
# Find process using port
lsof -i :3000
lsof -i :4000
lsof -i :80

# Kill process
kill -9 <PID>
```

### Caddy not starting
```bash
# Check for errors
caddy validate

# Get detailed logs
caddy run --debug
```

### Backend crashes
```bash
# Check Node.js version
node --version  # Should be 18+

# Check logs
tail -f CaddyServer-backend/error.log

# Reinstall dependencies
cd CaddyServer-backend
rm -rf node_modules package-lock.json
npm install
```

### Frontend not loading
```bash
# Clear cache
rm -rf CaddyServer-frontend/.vite
rm -rf CaddyServer-frontend/dist

# Rebuild
cd CaddyServer-frontend
npm run build
```

## 🎓 Learning Path

1. **Basics** (10 minutes)
   - [ ] Start the application
   - [ ] Explore the Dashboard
   - [ ] Check API endpoints in Dashboard

2. **Foundational** (30 minutes)
   - [ ] Read [README.md](README.md)
   - [ ] Add a server in the UI
   - [ ] Create a domain routing
   - [ ] Test the reverse proxy

3. **Intermediate** (1 hour)
   - [ ] Read [API_DOCS.md](API_DOCS.md)
   - [ ] Make direct API calls with curl
   - [ ] Review Caddyfile syntax
   - [ ] Test health checks

4. **Advanced** (2+ hours)
   - [ ] Read [CADDY_INTEGRATION.md](CADDY_INTEGRATION.md)
   - [ ] Configure TLS/HTTPS
   - [ ] Set up load balancing
   - [ ] Implement custom Caddyfile rules

5. **Production** (as needed)
   - [ ] Read [PRODUCTION_DEPLOYMENT.md](PRODUCTION_DEPLOYMENT.md)
   - [ ] Configure firewall
   - [ ] Set up monitoring
   - [ ] Plan backup strategy

## 📖 Documentation Files

| File | Purpose |
|------|---------|
| [README.md](README.md) | Project overview and features |
| [API_DOCS.md](API_DOCS.md) | Complete API reference |
| [CADDY_INTEGRATION.md](CADDY_INTEGRATION.md) | Caddy best practices & advanced features |
| [PRODUCTION_DEPLOYMENT.md](PRODUCTION_DEPLOYMENT.md) | Production setup & hardening |

## 🔗 Useful Links

- [Caddy Server Official Docs](https://caddyserver.com/docs/)
- [Caddyfile Syntax](https://caddyserver.com/docs/caddyfile)
- [Admin API Guide](https://caddyserver.com/docs/api)
- [Reverse Proxy Handler](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)
- [Node.js Documentation](https://nodejs.org/docs/)
- [React Documentation](https://react.dev)

## 💡 Tips & Tricks

### Use Caddy for local development
```caddy
localhost:80 {
    reverse_proxy localhost:8080
}
```

### Enable detailed logging
```caddy
{
    log {
        level debug
    }
}
```

### Test API with HTTPie
```bash
# More readable than curl
http localhost:4000/api/servers

# With pretty JSON
http localhost:4000/api/health --pretty=all
```

### Monitor in real-time
```bash
# Watch all API calls
watch -n 1 'curl -s http://localhost:4000/api/servers | jq length'

# Monitor port usage
watch -n 1 'netstat -tulpn | grep -E "3000|4000|80|443"'
```

## 🚦 Status Indicators

### System Health
- 🟢 **Green** - All services running normally
- 🟡 **Yellow** - Degraded performance or warnings
- 🔴 **Red** - Critical error or service down

### Caddy Status
- 🟢 **Ready** - Caddy is running and responsive
- 🟡 **Offline** - Caddy is not responding to admin API
- 🔴 **Error** - Critical Caddy error

## 📞 Getting Help

### Check Documentation
1. [README.md](README.md) - General info
2. [API_DOCS.md](API_DOCS.md) - API reference
3. [CADDY_INTEGRATION.md](CADDY_INTEGRATION.md) - Caddy features
4. [PRODUCTION_DEPLOYMENT.md](PRODUCTION_DEPLOYMENT.md) - Production guide

### Debug Issues
```bash
# Check all services
systemctl status caddy caddy-manager 2>/dev/null || echo "Not using systemd"

# View error logs
tail -f /var/log/caddy/access.log
tail -f /tmp/caddy-manager.log

# Test endpoints
curl -v http://localhost:4000/api/health
curl -v http://localhost:2019/config
```

### Community Resources
- [Caddy Community Forum](https://caddy.community)
- [GitHub Issues](https://github.com/caddyserver/caddy/issues)
- [Stack Overflow](https://stackoverflow.com/questions/tagged/caddy)

## 🎉 Next Steps

- [ ] Explore all sections of the Dashboard
- [ ] Create your first server and domain routing
- [ ] Configure HTTPS/TLS
- [ ] Set up load balancing across multiple backends
- [ ] Deploy to production with the Production Deployment Guide
- [ ] Integrate with your CI/CD pipeline

---

**Version:** 1.0.0  
**Last Updated:** 2024  
**Caddy Version:** 2.7.4+

**Happy Server Managing! 🚀**
