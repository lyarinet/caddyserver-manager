#!/bin/bash
# Kill any rogue processes on ports 3000 and 4000
echo "🧹 Clearing ports..."
fuser -k 3000/tcp 2>/dev/null || true
fuser -k 4000/tcp 2>/dev/null || true

# Project root directory
PROJECT_ROOT=$(pwd)

echo "Starting Caddy Manager Fullstack App..."

# Start Backend
echo "📡 Starting Backend Middleware..."
cd "$PROJECT_ROOT/CaddyServer-backend"
if [ ! -d "node_modules" ]; then npm install; fi
npm start &
BACKEND_PID=$!

# Start Frontend
echo "💻 Starting Frontend..."
cd "$PROJECT_ROOT/CaddyServer-frontend"
if [ ! -d "node_modules" ]; then npm install; fi
npm run dev &
FRONTEND_PID=$!

# Handle shutdown
trap "echo 'Terminating...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" SIGINT SIGTERM EXIT

# Wait for both processes
wait
