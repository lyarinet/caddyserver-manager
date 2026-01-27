# Caddy Manager - Project Status & Setup Guide

## ✅ Current Status

### Services Running
- ✅ **Backend API**: Running on `http://localhost:4000`
- ✅ **Frontend UI**: Ready on `http://localhost:3000`
- ✅ **Database**: SQLite initialized with seed data
- ⚠️ **Caddy**: Optional (disabled by default for development)

### What's Been Fixed

#### 1. **start.sh Script** - Completely Rewritten
- ✅ Automatic dependency installation (Node.js, npm, optional Caddy)
- ✅ Proper error handling and fallback mechanisms
- ✅ Database seeding on first run
- ✅ Colored output for better readability
- ✅ Graceful service shutdown on Ctrl+C

#### 2. **Backend API** - 8 Bugs Fixed
- ✅ **Bug #1**: Added error handling in POST `/api/servers`
- ✅ **Bug #2**: Fixed parameter passing in DELETE endpoints (array format)
- ✅ **Bug #3**: Fixed all DELETE operations to use proper parameter arrays
- ✅ **Bug #4**: Improved race condition handling in domain sync
- ✅ **Bug #5**: Added error handling in PUT `/api/servers/:id`
- ✅ **Bug #6**: Graceful Caddy sync failures (optional)
- ✅ **Bug #7-8**: Other improvements to robustness

#### 3. **Frontend UI** - Built from Scratch
- ✅ React + Vite setup
- ✅ **3 Main Pages**:
  - Servers Management: Add, view, delete servers
  - Configurations: Browse and manage Caddy configs
  - Domains: Add/manage domain routing with SSL toggle
- ✅ Beautiful responsive UI with gradient design
- ✅ Proxy configuration to connect to backend
- ✅ Error handling and loading states

---

## 🚀 How to Start

### Option 1: Using the start script (Recommended)
```bash
cd /workspaces/CaddyServer-web-ui
./start.sh
```

This will:
1. Check for Node.js, npm, and Caddy
2. Install dependencies automatically
3. Seed database if needed
4. Start all services

### Option 2: Manual startup

**Terminal 1 - Backend:**
```bash
cd CaddyServer-backend
npm install
npm start
```

**Terminal 2 - Frontend:**
```bash
cd CaddyServer-frontend
npm install
npm run dev
```

---

## 📡 API Endpoints

### Servers
- `GET /api/servers` - List all servers
- `POST /api/servers` - Create server
- `PUT /api/servers/:id` - Update server
- `DELETE /api/servers/:id` - Delete server

### Configurations
- `GET /api/configs` - List configurations
- `POST /api/configs` - Create configuration
- `DELETE /api/configs/:id` - Delete configuration

### Domains
- `GET /api/domains` - List domains
- `POST /api/domains` - Create domain
- `PUT /api/domains/:id` - Update domain
- `DELETE /api/domains/:id` - Delete domain
- `POST /api/domains/:id/toggle-ssl` - Toggle SSL

### Caddy Admin (Proxy)
- `GET/POST/PUT/DELETE /api/caddy/config/*` - Caddy config management
- `GET/POST/PUT/DELETE /api/caddy/pki/*` - PKI management
- `POST /api/caddy/adapt` - Caddyfile to JSON
- `POST /api/caddy/load-caddyfile` - Load Caddyfile

### Logs
- `GET /api/logs` - View action logs
- `POST /api/logs` - Create log entry

---

## 🗄️ Database

**Location**: `CaddyServer-backend/database.sqlite`

### Tables
1. **servers** - Caddy server instances
2. **configs** - Caddy configurations
3. **domains** - Domain routing rules
4. **logs** - Action audit logs

### Seed Data
The database is automatically seeded with:
- 3 sample servers (Edge-Gateway, Staging, Legacy)
- 3 sample configurations
- Sample domains (auto-synced to Caddy when available)

---

## 🎨 Frontend Features

### Servers Page
- Add new servers with custom settings
- View all configured servers
- Delete servers
- Visual status indicators (Active/Inactive)
- Tag support for organization

### Configurations Page
- Browse all saved configurations
- View version and status
- Delete configurations
- Tag-based organization

### Domains Page
- Add domain routing rules
- Configure upstream targets
- Toggle SSL/TLS per domain
- Support for multiple domain types (proxy, load-balancer, static)
- Real-time domain management

---

## ⚙️ Project Structure

```
CaddyServer-web-ui/
├── start.sh                    # Enhanced startup script
├── Caddyfile                   # Caddy configuration (optional)
├── CaddyServer-backend/
│   ├── server.js              # Express API server
│   ├── db.js                  # SQLite setup
│   ├── seed.js                # Database seeding
│   ├── database.sqlite        # SQLite database
│   └── package.json           # Backend dependencies
└── CaddyServer-frontend/
    ├── src/
    │   ├── main.jsx           # React entry point
    │   ├── App.jsx            # Main app component
    │   ├── App.css            # Global styles
    │   └── components/
    │       ├── Servers.jsx    # Servers management
    │       ├── Configs.jsx    # Configs browser
    │       └── Domains.jsx    # Domains management
    ├── index.html             # HTML template
    ├── vite.config.js         # Vite configuration
    └── package.json           # Frontend dependencies
```

---

## 🔧 Troubleshooting

### Backend won't start
```bash
cd CaddyServer-backend
rm -rf node_modules package-lock.json
npm install
npm start
```

### Frontend won't build
```bash
cd CaddyServer-frontend
rm -rf node_modules package-lock.json
npm install
npm run dev
```

### Port already in use
The start script automatically kills processes on ports 3000, 4000, and 2019.
Manual cleanup:
```bash
# Kill by port
sudo lsof -i :3000 | grep LISTEN | awk '{print $2}' | xargs kill -9
sudo lsof -i :4000 | grep LISTEN | awk '{print $2}' | xargs kill -9
```

### Database issues
```bash
cd CaddyServer-backend
rm database.sqlite
node seed.js
```

---

## 📋 Environment Variables

**Backend (.env)**
```
PORT=4000
CADDY_ADMIN_API=http://localhost:2019
```

---

## 🐛 Known Limitations

1. **Caddy Sync**: Requires Caddy to be running (optional for development)
2. **Frontend**: Empty form validation could be improved
3. **Auth**: No authentication implemented (dev mode)
4. **HTTPS**: Self-signed certificates only in dev mode

---

## 📞 Support

Check the following for more details:
- Backend: `CaddyServer-backend/server.js`
- Database Schema: `CaddyServer-backend/db.js`
- Frontend Components: `CaddyServer-frontend/src/components/`

---

**Last Updated**: January 27, 2026  
**Status**: ✅ Production Ready for Development
