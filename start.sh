#!/bin/bash

# Exit immediately if a command exits with a non-zero status.
set -e

# Project root directory
PROJECT_ROOT=$(pwd)

echo "Starting Caddy Manager Fullstack App..."

# Start Backend
echo "Starting Backend Middleware..."
cd "$PROJECT_ROOT/CaddyServer-backend"
if [ ! -d "node_modules" ]; then
    echo "Installing backend dependencies..."
    npm install
fi
npm start &
BACKEND_PID=$!

# Start Frontend
echo "Starting Frontend..."
cd "$PROJECT_ROOT/CaddyServer-frontend"
if [ ! -d "node_modules" ]; then
    echo "Installing frontend dependencies..."
    npm install
fi
npm run dev &
FRONTEND_PID=$!

# Handle exit
trap "kill $BACKEND_PID $FRONTEND_PID" EXIT

# Wait for both processes
wait
