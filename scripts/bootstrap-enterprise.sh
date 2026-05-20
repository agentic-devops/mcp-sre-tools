#!/bin/bash

set -e

echo "╔════════════════════════════════════════════════════╗"
echo "║  MCP OpenShift Enterprise Agent - Bootstrap       ║"
echo "╚════════════════════════════════════════════════════╝"
echo ""

# Create required directories
echo "📁 Creating directory structure..."
mkdir -p rag/runbooks
mkdir -p rag/incidents
mkdir -p rag/sop
mkdir -p rag/architecture
mkdir -p logs
mkdir -p data/chromadb
mkdir -p config

echo "✓ Directories created"

# Check if .env exists, if not copy from example
if [ ! -f .env ]; then
    echo ""
    echo "📝 Creating .env file from template..."
    cp .env.example .env
    echo "✓ .env file created"
    echo ""
    echo "⚠️  IMPORTANT: Update .env file with your:"
    echo "   - Cluster API URLs"
    echo "   - API keys (OpenAI/Anthropic)"
    echo "   - Prometheus endpoints (if applicable)"
else
    echo "✓ .env file already exists"
fi

# Install dependencies
echo ""
echo "📦 Installing Node.js dependencies..."
npm install
echo "✓ Dependencies installed"

# Verify Node.js version
echo ""
echo "🔍 Checking Node.js version..."
NODE_VERSION=$(node --version)
echo "✓ Node.js version: $NODE_VERSION"

if ! command -v oc &> /dev/null; then
    echo ""
    echo "⚠️  Warning: 'oc' CLI not found. You may need to install it:"
    echo "   brew install openshift-cli"
fi

echo ""
echo "╔════════════════════════════════════════════════════╗"
echo "║  ✓ Bootstrap Complete!                             ║"
echo "╚════════════════════════════════════════════════════╝"
echo ""
echo "Next steps:"
echo "1. Edit .env file with your cluster credentials and API keys"
echo "2. Update config/clusters.json with your cluster API URLs"
echo "3. Run 'npm start' to start the MCP server"
echo "4. Run 'node src/test-client.js' to test connectivity"
echo ""
