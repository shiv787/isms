#!/usr/bin/env bash
set -euo pipefail
# Self-signed certificate for local development. For production use letsencrypt.sh.
CERT_DIR="${CERT_DIR:-./certs}"
mkdir -p "$CERT_DIR"
openssl req -x509 -newkey rsa:2048 -nodes \
  -keyout "$CERT_DIR/server.key" -out "$CERT_DIR/server.crt" \
  -days 365 -subj '/CN=localhost'
echo "Now set SSL_CERT_FILE=$CERT_DIR/server.crt SSL_KEY_FILE=$CERT_DIR/server.key"
