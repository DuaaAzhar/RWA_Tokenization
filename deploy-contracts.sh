#!/bin/bash

# RWA Tokenization - Deploy Contracts & Update Config
# Use this when you need to redeploy contracts (e.g., after node restart)

set -e

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m'

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BLOCKCHAIN_DIR="$PROJECT_ROOT/blockchain"
BACKEND_DIR="$PROJECT_ROOT/backend"
FRONTEND_DIR="$PROJECT_ROOT/frontend"

echo -e "${BLUE}[INFO]${NC} Deploying contracts to localhost..."

# Check if Hardhat node is running
if ! nc -z localhost 8545 2>/dev/null; then
    echo -e "${RED}[ERROR]${NC} Hardhat node is not running on port 8545"
    echo "Start the node first with: cd blockchain && npm run node"
    exit 1
fi

# Deploy contracts
(cd "$BLOCKCHAIN_DIR" && npm run deploy:local)

# Read deployment file
DEPLOYMENT_FILE="$BLOCKCHAIN_DIR/deployments-localhost.json"

if [ ! -f "$DEPLOYMENT_FILE" ]; then
    echo -e "${RED}[ERROR]${NC} Deployment file not found"
    exit 1
fi

# Extract addresses
KYC_REGISTRY=$(grep -o '"KYCRegistry": "[^"]*"' "$DEPLOYMENT_FILE" | sed 's/"KYCRegistry": "//;s/"//')
RWA_FACTORY=$(grep -o '"RWAFactory": "[^"]*"' "$DEPLOYMENT_FILE" | sed 's/"RWAFactory": "//;s/"//')
MARKETPLACE=$(grep -o '"RWAMarketplace": "[^"]*"' "$DEPLOYMENT_FILE" | sed 's/"RWAMarketplace": "//;s/"//')
STAKING=$(grep -o '"RWAStaking": "[^"]*"' "$DEPLOYMENT_FILE" | sed 's/"RWAStaking": "//;s/"//')
GOVERNANCE=$(grep -o '"RWAGovernance": "[^"]*"' "$DEPLOYMENT_FILE" | sed 's/"RWAGovernance": "//;s/"//')

echo -e "${BLUE}[INFO]${NC} Updating frontend .env..."
sed -i "s|^VITE_KYC_REGISTRY_ADDRESS=.*|VITE_KYC_REGISTRY_ADDRESS=$KYC_REGISTRY|" "$FRONTEND_DIR/.env"
sed -i "s|^VITE_RWA_FACTORY_ADDRESS=.*|VITE_RWA_FACTORY_ADDRESS=$RWA_FACTORY|" "$FRONTEND_DIR/.env"
sed -i "s|^VITE_MARKETPLACE_ADDRESS=.*|VITE_MARKETPLACE_ADDRESS=$MARKETPLACE|" "$FRONTEND_DIR/.env"
sed -i "s|^VITE_STAKING_ADDRESS=.*|VITE_STAKING_ADDRESS=$STAKING|" "$FRONTEND_DIR/.env"
sed -i "s|^VITE_GOVERNANCE_ADDRESS=.*|VITE_GOVERNANCE_ADDRESS=$GOVERNANCE|" "$FRONTEND_DIR/.env"

echo -e "${BLUE}[INFO]${NC} Updating backend .env..."
sed -i "s|^KYC_REGISTRY_ADDRESS=.*|KYC_REGISTRY_ADDRESS=$KYC_REGISTRY|" "$BACKEND_DIR/.env"
sed -i "s|^RWA_FACTORY_ADDRESS=.*|RWA_FACTORY_ADDRESS=$RWA_FACTORY|" "$BACKEND_DIR/.env"
sed -i "s|^MARKETPLACE_ADDRESS=.*|MARKETPLACE_ADDRESS=$MARKETPLACE|" "$BACKEND_DIR/.env"
sed -i "s|^STAKING_ADDRESS=.*|STAKING_ADDRESS=$STAKING|" "$BACKEND_DIR/.env"
sed -i "s|^GOVERNANCE_ADDRESS=.*|GOVERNANCE_ADDRESS=$GOVERNANCE|" "$BACKEND_DIR/.env"

echo ""
echo -e "${GREEN}[SUCCESS]${NC} Contracts deployed and config updated!"
echo ""
echo "Contract Addresses:"
echo "  KYC Registry:   $KYC_REGISTRY"
echo "  RWA Factory:    $RWA_FACTORY"
echo "  Marketplace:    $MARKETPLACE"
echo "  Staking:        $STAKING"
echo "  Governance:     $GOVERNANCE"
echo ""
echo -e "${BLUE}[INFO]${NC} Remember to restart the frontend for changes to take effect!"
