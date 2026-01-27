#!/bin/bash

# RWA Tokenization Platform - Startup Script
# This script starts the blockchain, deploys contracts, and runs all services

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Project directories
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BLOCKCHAIN_DIR="$PROJECT_ROOT/blockchain"
BACKEND_DIR="$PROJECT_ROOT/backend"
FRONTEND_DIR="$PROJECT_ROOT/frontend"

# PID files for cleanup
PIDS_FILE="$PROJECT_ROOT/.running_pids"

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to cleanup background processes
cleanup() {
    print_warning "Shutting down services..."
    if [ -f "$PIDS_FILE" ]; then
        while read pid; do
            if kill -0 "$pid" 2>/dev/null; then
                kill "$pid" 2>/dev/null || true
            fi
        done < "$PIDS_FILE"
        rm -f "$PIDS_FILE"
    fi
    print_status "Cleanup complete"
    exit 0
}

# Trap SIGINT and SIGTERM
trap cleanup SIGINT SIGTERM

# Function to wait for a port to be available
wait_for_port() {
    local port=$1
    local max_attempts=${2:-30}
    local attempt=1

    print_status "Waiting for port $port to be available..."
    while ! nc -z localhost "$port" 2>/dev/null; do
        if [ $attempt -ge $max_attempts ]; then
            print_error "Timeout waiting for port $port"
            return 1
        fi
        sleep 1
        ((attempt++))
    done
    print_success "Port $port is ready"
    return 0
}

# Function to update env files with deployed contract addresses
update_env_files() {
    local deployment_file="$BLOCKCHAIN_DIR/deployments-localhost.json"

    if [ ! -f "$deployment_file" ]; then
        print_error "Deployment file not found: $deployment_file"
        return 1
    fi

    print_status "Reading deployed contract addresses..."

    # Extract addresses using grep and sed (works without jq)
    KYC_REGISTRY=$(grep -o '"KYCRegistry": "[^"]*"' "$deployment_file" | sed 's/"KYCRegistry": "//;s/"//')
    RWA_FACTORY=$(grep -o '"RWAFactory": "[^"]*"' "$deployment_file" | sed 's/"RWAFactory": "//;s/"//')
    MARKETPLACE=$(grep -o '"RWAMarketplace": "[^"]*"' "$deployment_file" | sed 's/"RWAMarketplace": "//;s/"//')
    STAKING=$(grep -o '"RWAStaking": "[^"]*"' "$deployment_file" | sed 's/"RWAStaking": "//;s/"//')
    GOVERNANCE=$(grep -o '"RWAGovernance": "[^"]*"' "$deployment_file" | sed 's/"RWAGovernance": "//;s/"//')

    print_status "Updating frontend .env..."
    # Update frontend .env
    if [ -f "$FRONTEND_DIR/.env" ]; then
        sed -i "s|^VITE_KYC_REGISTRY_ADDRESS=.*|VITE_KYC_REGISTRY_ADDRESS=$KYC_REGISTRY|" "$FRONTEND_DIR/.env"
        sed -i "s|^VITE_RWA_FACTORY_ADDRESS=.*|VITE_RWA_FACTORY_ADDRESS=$RWA_FACTORY|" "$FRONTEND_DIR/.env"
        sed -i "s|^VITE_MARKETPLACE_ADDRESS=.*|VITE_MARKETPLACE_ADDRESS=$MARKETPLACE|" "$FRONTEND_DIR/.env"
        sed -i "s|^VITE_STAKING_ADDRESS=.*|VITE_STAKING_ADDRESS=$STAKING|" "$FRONTEND_DIR/.env"
        sed -i "s|^VITE_GOVERNANCE_ADDRESS=.*|VITE_GOVERNANCE_ADDRESS=$GOVERNANCE|" "$FRONTEND_DIR/.env"
        print_success "Frontend .env updated"
    else
        print_warning "Frontend .env not found, copying from .env.example"
        cp "$FRONTEND_DIR/.env.example" "$FRONTEND_DIR/.env"
        sed -i "s|^VITE_KYC_REGISTRY_ADDRESS=.*|VITE_KYC_REGISTRY_ADDRESS=$KYC_REGISTRY|" "$FRONTEND_DIR/.env"
        sed -i "s|^VITE_RWA_FACTORY_ADDRESS=.*|VITE_RWA_FACTORY_ADDRESS=$RWA_FACTORY|" "$FRONTEND_DIR/.env"
        sed -i "s|^VITE_MARKETPLACE_ADDRESS=.*|VITE_MARKETPLACE_ADDRESS=$MARKETPLACE|" "$FRONTEND_DIR/.env"
        sed -i "s|^VITE_STAKING_ADDRESS=.*|VITE_STAKING_ADDRESS=$STAKING|" "$FRONTEND_DIR/.env"
        sed -i "s|^VITE_GOVERNANCE_ADDRESS=.*|VITE_GOVERNANCE_ADDRESS=$GOVERNANCE|" "$FRONTEND_DIR/.env"
    fi

    print_status "Updating backend .env..."
    # Update backend .env
    if [ -f "$BACKEND_DIR/.env" ]; then
        sed -i "s|^KYC_REGISTRY_ADDRESS=.*|KYC_REGISTRY_ADDRESS=$KYC_REGISTRY|" "$BACKEND_DIR/.env"
        sed -i "s|^RWA_FACTORY_ADDRESS=.*|RWA_FACTORY_ADDRESS=$RWA_FACTORY|" "$BACKEND_DIR/.env"
        sed -i "s|^MARKETPLACE_ADDRESS=.*|MARKETPLACE_ADDRESS=$MARKETPLACE|" "$BACKEND_DIR/.env"
        sed -i "s|^STAKING_ADDRESS=.*|STAKING_ADDRESS=$STAKING|" "$BACKEND_DIR/.env"
        sed -i "s|^GOVERNANCE_ADDRESS=.*|GOVERNANCE_ADDRESS=$GOVERNANCE|" "$BACKEND_DIR/.env"
        print_success "Backend .env updated"
    else
        print_warning "Backend .env not found, copying from .env.example"
        cp "$BACKEND_DIR/.env.example" "$BACKEND_DIR/.env"
        sed -i "s|^KYC_REGISTRY_ADDRESS=.*|KYC_REGISTRY_ADDRESS=$KYC_REGISTRY|" "$BACKEND_DIR/.env"
        sed -i "s|^RWA_FACTORY_ADDRESS=.*|RWA_FACTORY_ADDRESS=$RWA_FACTORY|" "$BACKEND_DIR/.env"
        sed -i "s|^MARKETPLACE_ADDRESS=.*|MARKETPLACE_ADDRESS=$MARKETPLACE|" "$BACKEND_DIR/.env"
        sed -i "s|^STAKING_ADDRESS=.*|STAKING_ADDRESS=$STAKING|" "$BACKEND_DIR/.env"
        sed -i "s|^GOVERNANCE_ADDRESS=.*|GOVERNANCE_ADDRESS=$GOVERNANCE|" "$BACKEND_DIR/.env"
    fi

    print_success "All environment files updated with contract addresses"
    echo ""
    echo "Contract Addresses:"
    echo "  KYC Registry:   $KYC_REGISTRY"
    echo "  RWA Factory:    $RWA_FACTORY"
    echo "  Marketplace:    $MARKETPLACE"
    echo "  Staking:        $STAKING"
    echo "  Governance:     $GOVERNANCE"
    echo ""
}

# Function to install dependencies
install_deps() {
    print_status "Installing dependencies..."

    if [ ! -d "$BLOCKCHAIN_DIR/node_modules" ]; then
        print_status "Installing blockchain dependencies..."
        (cd "$BLOCKCHAIN_DIR" && npm install)
    fi

    if [ ! -d "$BACKEND_DIR/node_modules" ]; then
        print_status "Installing backend dependencies..."
        (cd "$BACKEND_DIR" && npm install)
    fi

    if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
        print_status "Installing frontend dependencies..."
        (cd "$FRONTEND_DIR" && npm install)
    fi

    print_success "All dependencies installed"
}

# Main execution
main() {
    echo ""
    echo "=============================================="
    echo "   RWA Tokenization Platform Startup Script"
    echo "=============================================="
    echo ""

    # Clear previous PIDs file
    rm -f "$PIDS_FILE"

    # Check for required commands
    if ! command -v node &> /dev/null; then
        print_error "Node.js is not installed"
        exit 1
    fi

    if ! command -v npm &> /dev/null; then
        print_error "npm is not installed"
        exit 1
    fi

    # Install dependencies if needed
    install_deps

    # Step 1: Start Hardhat Node
    print_status "Starting Hardhat blockchain node..."
    (cd "$BLOCKCHAIN_DIR" && npm run node > /tmp/hardhat-node.log 2>&1) &
    HARDHAT_PID=$!
    echo $HARDHAT_PID >> "$PIDS_FILE"

    # Wait for Hardhat node to be ready
    wait_for_port 8545 60
    sleep 2  # Extra wait for node to fully initialize

    # Step 2: Deploy contracts
    print_status "Deploying smart contracts..."
    (cd "$BLOCKCHAIN_DIR" && npm run deploy:local)

    # Step 3: Update environment files
    update_env_files

    # Step 4: Start Backend (optional - requires MongoDB)
    print_status "Starting backend server..."
    (cd "$BACKEND_DIR" && npm run dev > /tmp/backend.log 2>&1) &
    BACKEND_PID=$!
    echo $BACKEND_PID >> "$PIDS_FILE"

    # Wait for backend
    wait_for_port 5000 30 || print_warning "Backend may have failed to start (check if MongoDB is running)"

    # Step 5: Start Frontend
    print_status "Starting frontend development server..."
    (cd "$FRONTEND_DIR" && npm run dev > /tmp/frontend.log 2>&1) &
    FRONTEND_PID=$!
    echo $FRONTEND_PID >> "$PIDS_FILE"

    # Wait for frontend (port 3000 per vite.config.js)
    wait_for_port 3000 30

    echo ""
    echo "=============================================="
    print_success "All services started successfully!"
    echo "=============================================="
    echo ""
    echo "Services running:"
    echo "  - Hardhat Node:  http://localhost:8545 (PID: $HARDHAT_PID)"
    echo "  - Backend API:   http://localhost:5000 (PID: $BACKEND_PID)"
    echo "  - Frontend:      http://localhost:3000 (PID: $FRONTEND_PID)"
    echo ""
    echo "Logs:"
    echo "  - Hardhat: /tmp/hardhat-node.log"
    echo "  - Backend: /tmp/backend.log"
    echo "  - Frontend: /tmp/frontend.log"
    echo ""
    echo "Press Ctrl+C to stop all services"
    echo ""

    # Keep script running and wait for interrupt
    wait
}

# Run main function
main "$@"
