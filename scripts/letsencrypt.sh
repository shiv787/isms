#!/usr/bin/env bash
set -euo pipefail
DOMAIN="${1:?usage: $0 <domain>}"
EMAIL="${2:?usage: $0 <domain> <email>}"
which certbot >/dev/null || { echo "install certbot first"; exit 1; }
sudo certbot certonly --standalone -d "$DOMAIN" -m "$EMAIL" --agree-tos -n
echo "Certs at /etc/letsencrypt/live/$DOMAIN/"
