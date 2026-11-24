#!/usr/bin/env bash
# Restore a MySQL backup. DESTRUCTIVE: replaces the current database.
# Usage: restore.sh s3://tsr-backups/mysql/theseorush-20261124T011500Z.sql.gz
set -euo pipefail
SRC="${1:?backup object URL required}"
COMPOSE="docker compose -f /opt/theseorush/infrastructure/docker/docker-compose.prod.yml"
read -r -p "This will overwrite the production database. Type RESTORE to continue: " ok
[ "$ok" = "RESTORE" ] || { echo "aborted"; exit 1; }
TMP=$(mktemp)
aws s3 cp "$SRC" "$TMP" ${S3_ENDPOINT_URL:+--endpoint-url "$S3_ENDPOINT_URL"}
aws s3 cp "$SRC.sha256" "$TMP.sha256" ${S3_ENDPOINT_URL:+--endpoint-url "$S3_ENDPOINT_URL"} && (cd "$(dirname "$TMP")" && sed "s#[^ ]*\$#$(basename "$TMP")#" "$TMP.sha256" | sha256sum -c -)
$COMPOSE stop api worker web
gunzip -c "$TMP" | $COMPOSE exec -T mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"'
$COMPOSE start api worker web
rm -f "$TMP" "$TMP.sha256"
echo "restore complete"
