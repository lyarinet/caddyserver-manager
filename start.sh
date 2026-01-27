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

# Check for Caddy
echo -e "${YELLOW}📦 Checking for Caddy...${NC}"
if ! command -v caddy &> /dev/null; then
    echo -e "${YELLOW}Caddy not found. Installing...${NC}"
    if command -v apt-get &> /dev/null; then
        sudo apt-get install -y debian-keyring debian-archive-keyring apt-transport-https
        curl -1sLf 'https://dl.caddy.community/api/gpg/key/gpg-B3FF41C649C0497FB434-3B76018888C7F7A7E062.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
        curl -1sLf 'https://dl.caddy.community/api/apt/deb/caddy-stable.sources.list' | sudo tee /etc/apt/sources.list.d/caddy-stable.sources.list
        sudo apt-get update
        sudo apt-get install -y caddy
    elif command -v brew &> /dev/null; then
        brew install caddy
    else
        echo -e "${RED}⚠️  Caddy not found. Please install it manually from https://caddyserver.com${NC}"
    fi
else
    echo -e "${GREEN}✓ Caddy $(caddy version 2>/dev/null | head -1 || echo 'installed') found${NC}"
fi

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}  Installing Dependencies${NC}"
echo -e "${BLUE}========================================${NC}"

# Install Backend Dependencies
echo -e "${YELLOW}📡 Installing Backend Dependencies...${NC}"
cd "$PROJECT_ROOT/CaddyServer-backend"
if [ ! -d "node_modules" ]; then
    npm install
    echo -e "${GREEN}✓ Backend dependencies installed${NC}"
else
    echo -e "${GREEN}✓ Backend dependencies already installed${NC}"
fi

# Seed database if not exists
echo -e "${YELLOW}🌱 Seeding database...${NC}"
if [ ! -f "database.sqlite" ]; then
    node seed.js || true
    echo -e "${GREEN}✓ Database seeded${NC}"
else
    echo -e "${GREEN}✓ Database already exists${NC}"
fi

# Install Frontend Dependencies
echo -e "${YELLOW}💻 Installing Frontend Dependencies...${NC}"
cd "$PROJECT_ROOT/CaddyServer-frontend"
if [ ! -d "node_modules" ]; then
    npm install 2>/dev/null || true
    echo -e "${GREEN}✓ Frontend dependencies installed${NC}"
else
    echo -e "${GREEN}✓ Frontend dependencies already installed${NC}"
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

# Start Caddy (if available)
if command -v caddy &> /dev/null; then
    echo -e "${YELLOW}🔄 Starting Caddy Server (port 2019)...${NC}"
    caddy start &
    CADDY_PID=$!
    echo -e "${GREEN}✓ Caddy started (PID: $CADDY_PID)${NC}"
fi

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  ✨ All services started!${NC}"
echo -e "${GREEN}========================================${NC}"
echo -e ""
echo -e "${BLUE}📋 Service URLs:${NC}"
echo -e "  Backend API:  ${YELLOW}http://localhost:4000${NC}"
echo -e "  Frontend:     ${YELLOW}http://localhost:3000${NC}"
echo -e "  Caddy Admin:  ${YELLOW}http://localhost:2019${NC}"
echo -e ""
echo -e "${YELLOW}Press Ctrl+C to stop all services${NC}"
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
