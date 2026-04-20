#!/bin/bash
# EMPL Fabric Network Management Script
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"
FABRIC_NET_DIR="$ROOT_DIR/fabric-network"
CHANNEL_NAME="mychannel"
CC_NAME="employeecc"
CC_VERSION="1.0"
CC_SEQUENCE=1

export PATH=$PATH:$FABRIC_NET_DIR/bin

function print_step() {
  echo ""
  echo "=========================================="
  echo "  $1"
  echo "=========================================="
}

function generate_crypto() {
  print_step "Generating crypto material"
  mkdir -p "$FABRIC_NET_DIR"
  cryptogen generate --config="$SCRIPT_DIR/crypto-config.yaml" --output="$FABRIC_NET_DIR/crypto-config"
}

function generate_genesis() {
  print_step "Generating genesis block"
  mkdir -p "$FABRIC_NET_DIR/system-genesis-block"
  configtxgen \
    -profile TwoOrgsApplicationGenesis \
    -channelID system-channel \
    -outputBlock "$FABRIC_NET_DIR/system-genesis-block/genesis.block" \
    -configPath "$SCRIPT_DIR"
}

function start_network() {
  print_step "Starting Docker containers"
  docker-compose -f "$SCRIPT_DIR/docker-compose.yml" up -d orderer.example.com peer0.org1.example.com couchdb.org1.example.com ca.org1.example.com
  sleep 5
}

function create_channel() {
  print_step "Creating channel: $CHANNEL_NAME"
  docker exec fabric-cli peer channel create \
    -o orderer.example.com:7050 \
    -c "$CHANNEL_NAME" \
    --ordererTLSHostnameOverride orderer.example.com \
    --tls \
    --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem

  docker exec fabric-cli peer channel join -b "$CHANNEL_NAME.block"
}

function deploy_chaincode() {
  print_step "Deploying chaincode: $CC_NAME"

  # Install
  docker exec fabric-cli peer lifecycle chaincode install /opt/gopath/src/github.com/chaincode/employeecc

  # Get package ID
  CC_PACKAGE_ID=$(docker exec fabric-cli peer lifecycle chaincode queryinstalled | grep "$CC_NAME" | awk '{print $3}' | tr -d ',')
  echo "Package ID: $CC_PACKAGE_ID"

  # Approve
  docker exec fabric-cli peer lifecycle chaincode approveformyorg \
    -o orderer.example.com:7050 \
    --ordererTLSHostnameOverride orderer.example.com \
    --channelID "$CHANNEL_NAME" \
    --name "$CC_NAME" \
    --version "$CC_VERSION" \
    --package-id "$CC_PACKAGE_ID" \
    --sequence $CC_SEQUENCE \
    --tls \
    --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem

  # Commit
  docker exec fabric-cli peer lifecycle chaincode commit \
    -o orderer.example.com:7050 \
    --ordererTLSHostnameOverride orderer.example.com \
    --channelID "$CHANNEL_NAME" \
    --name "$CC_NAME" \
    --version "$CC_VERSION" \
    --sequence $CC_SEQUENCE \
    --tls \
    --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem

  echo "Chaincode deployed successfully"
}

function stop_network() {
  print_step "Stopping network"
  docker-compose -f "$SCRIPT_DIR/docker-compose.yml" down -v
}

case "$1" in
  up)
    generate_crypto
    generate_genesis
    start_network
    sleep 3
    create_channel
    deploy_chaincode
    print_step "Network is UP"
    ;;
  down)
    stop_network
    ;;
  restart)
    stop_network
    sleep 2
    "$0" up
    ;;
  *)
    echo "Usage: $0 {up|down|restart}"
    exit 1
    ;;
esac
