#!/bin/bash
set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Kill any rogue processes on ports 3000 and 4000
echo -e "${YELLOW}🧹 Clearing ports...${NC}"
fuser -k 3000/tcp 2>/dev/null || true
fuser -k 4000/tcp 2>/dev/null || true
fuser -k 2019/tcp 2>/dev/null || true

# Project root directory
PROJECT_ROOT=$(pwd)

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}  Caddy Manager Fullstack Setup${NC}"
echo -e "${BLUE}========================================${NC}"

# Check for Node.js
echo -e "${YELLOW}📦 Checking for Node.js...${NC}"
if ! command -v node &> /dev/null; then
    echo -e "${YELLOW}Node.js not found. Installing...${NC}"
    if command -v apt-get &> /dev/null; then
        sudo apt-get update
        sudo apt-get install -y nodejs npm
    elif command -v brew &> /dev/null; then
        brew install node
    else
        echo -e "${RED}❌ Please install Node.js manually${NC}"
        exit 1
    fi
else
    echo -e "${GREEN}✓ Node.js $(node -v) found${NC}"
fi

# Check for npm
echo -e "${YELLOW}📦 Checking for npm...${NC}"
if ! command -v npm &> /dev/null; then
    echo -e "${RED}❌ npm not found. Please install npm manually${NC}"
    exit 1
else
    echo -e "${GREEN}✓ npm $(npm -v) found${NC}"
fi

# Check for Caddy (Optional)
echo -e "${YELLOW}📦 Checking for Caddy...${NC}"
if ! command -v caddy &> /dev/null; then
    echo -e "${YELLOW}Caddy not found. Installing from binary...${NC}"
    if command -v apt-get &> /dev/null; then
        # Try installing caddy via apt (simpler method)
        sudo apt-get update -qq 2>/dev/null || true
        if sudo apt-get install -y -qq caddy 2>/dev/null; then
            echo -e "${GREEN}✓ Caddy installed via apt${NC}"
        else
            # Fallback: install via curl
            echo -e "${YELLOW}Apt installation failed, trying direct binary download...${NC}"
            CADDY_VERSION=$(curl -s 'https://api.github.com/repos/caddyserver/caddy/releases/latest' | grep -oP '"tag_name": "\Kv[^"]*')
            CADDY_URL="https://github.com/caddyserver/caddy/releases/download/${CADDY_VERSION}/caddy_${CADDY_VERSION#v}_linux_amd64.tar.gz"
            if curl -fsSL "$CADDY_URL" 2>/dev/null | tar xz -C /tmp/ 2>/dev/null && sudo mv /tmp/caddy /usr/local/bin/caddy && sudo chmod +x /usr/local/bin/caddy 2>/dev/null; then
                echo -e "${GREEN}✓ Caddy installed from binary${NC}"
            else
                echo -e "${YELLOW}⚠️  Caddy installation failed (optional - backend will work without it)${NC}"
            fi
        fi
    elif command -v brew &> /dev/null; then
        brew install caddy 2>/dev/null && echo -e "${GREEN}✓ Caddy installed via Homebrew${NC}" || echo -e "${YELLOW}⚠️  Caddy installation failed${NC}"
    else
        echo -e "${YELLOW}⚠️  Caddy not found. You can install it manually from https://caddyserver.com${NC}"
    fi
else
    echo -e "${GREEN}✓ Caddy installed${NC}"
fi

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}  Installing Dependencies${NC}"
echo -e "${BLUE}========================================${NC}"

# Install Backend Dependencies
echo -e "${YELLOW}📡 Installing Backend Dependencies...${NC}"
cd "$PROJECT_ROOT/CaddyServer-backend"
if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}Running npm install for backend...${NC}"
    if npm install; then
        echo -e "${GREEN}✓ Backend dependencies installed successfully${NC}"
    else
        echo -e "${RED}❌ Backend npm install failed${NC}"
        exit 1
    fi
else
    echo -e "${GREEN}✓ Backend dependencies already installed${NC}"
fi

# Verify backend installation
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ Backend package.json not found${NC}"
    exit 1
fi

# Seed database if not exists
echo -e "${YELLOW}🌱 Seeding database...${NC}"
if [ ! -f "database.sqlite" ]; then
    echo -e "${YELLOW}Creating initial database...${NC}"
    if node seed.js; then
        echo -e "${GREEN}✓ Database seeded successfully${NC}"
    else
        echo -e "${YELLOW}⚠️  Database seeding skipped (will use empty DB)${NC}"
    fi
else
    echo -e "${GREEN}✓ Database already exists${NC}"
fi

# Install Frontend Dependencies
echo -e "${YELLOW}💻 Installing Frontend Dependencies...${NC}"
cd "$PROJECT_ROOT/CaddyServer-frontend"
if [ -f "package.json" ]; then
    if [ ! -d "node_modules" ]; then
        echo -e "${YELLOW}Running npm install for frontend...${NC}"
        if npm install 2>&1 | tee /tmp/npm-install.log; then
            echo -e "${GREEN}✓ Frontend dependencies installed successfully${NC}"
        else
            echo -e "${YELLOW}⚠️  Frontend npm install had issues (frontend may not start)${NC}"
        fi
    else
        echo -e "${GREEN}✓ Frontend dependencies already installed${NC}"
    fi
else
    echo -e "${YELLOW}⚠️  No package.json found in frontend (frontend will skip)${NC}"
fi

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}  Starting Services${NC}"
echo -e "${BLUE}========================================${NC}"

# Start Backend
echo -e "${YELLOW}📡 Starting Backend Middleware (port 4000)...${NC}"
cd "$PROJECT_ROOT/CaddyServer-backend"
npm start &
BACKEND_PID=$!
echo -e "${GREEN}✓ Backend started (PID: $BACKEND_PID)${NC}"

sleep 2

# Start Frontend
echo -e "${YELLOW}💻 Starting Frontend (port 3000)...${NC}"
cd "$PROJECT_ROOT/CaddyServer-frontend"
if [ -f "package.json" ]; then
    npm run dev &
    FRONTEND_PID=$!
    echo -e "${GREEN}✓ Frontend started (PID: $FRONTEND_PID)${NC}"
else
    echo -e "${YELLOW}⚠️  No package.json found in frontend${NC}"
    FRONTEND_PID=""
fi

sleep 2

# Start Caddy (Optional - disabled by default for development)
# Uncomment below to enable Caddy proxy layer
# if command -v caddy &> /dev/null; then
#     echo -e "${YELLOW}🔄 Starting Caddy Server...${NC}"
#     cd "$PROJECT_ROOT"
#     caddy start --config Caddyfile &
#     CADDY_PID=$!
#     echo -e "${GREEN}✓ Caddy started (PID: $CADDY_PID)${NC}"
# fi
CADDY_PID=""

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  ✨ All services started!${NC}"
echo -e "${GREEN}========================================${NC}"
echo -e ""
echo -e "${BLUE}📋 Service URLs:${NC}"
echo -e "  🌐 Frontend UI:       ${YELLOW}http://localhost:3000${NC}"
echo -e "  📡 Backend API:       ${YELLOW}http://localhost:4000${NC}"
echo -e "  ⚙️  Caddy Admin API:   ${YELLOW}http://localhost:2019${NC}"
echo -e ""
echo -e "${BLUE}📌 For Development:${NC}"
echo -e "  - Open Frontend:      ${YELLOW}http://localhost:3000${NC}"
echo -e "  - Test Backend:       ${YELLOW}curl http://localhost:4000/api/servers${NC}"
echo -e "  - Backend Docs:       ${YELLOW}Check CaddyServer-backend/server.js for available endpoints${NC}"
echo -e ""
echo -e "${YELLOW}⏹️  Press Ctrl+C to stop all services${NC}"
echo -e ""

# Handle shutdown
cleanup() {
    echo -e "${YELLOW}Terminating services...${NC}"
    kill $BACKEND_PID 2>/dev/null || true
    [ -n "$FRONTEND_PID" ] && kill $FRONTEND_PID 2>/dev/null || true
    [ -n "$CADDY_PID" ] && kill $CADDY_PID 2>/dev/null || true
    echo -e "${GREEN}✓ All services stopped${NC}"
}

trap cleanup SIGINT SIGTERM EXIT

# Wait for all processes
wait
