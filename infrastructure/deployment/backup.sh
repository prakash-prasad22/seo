#!/usr/bin/env bash
# Nightly MySQL backup → gzip → S3-compatible storage, with retention.
# Cron: 15 1 * * * /opt/theseorush/infrastructure/deployment/backup.sh >> /var/log/tsr-backup.log 2>&1
set -euo pipefail
: "${BACKUP_BUCKET:?set BACKUP_BUCKET, e.g. s3://tsr-backups}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
FILE="/tmp/theseorush-${STAMP}.sql.gz"
COMPOSE="docker compose -f /opt/theseorush/infrastructure/docker/docker-compose.prod.yml"

# --single-transaction gives a consistent InnoDB snapshot without locking tables
$COMPOSE exec -T mysql sh -c 'mysqldump --single-transaction --routines --triggers --set-gtid-purged=OFF -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"' | gzip -9 > "$FILE"
sha256sum "$FILE" > "$FILE.sha256"
aws s3 cp "$FILE" "$BACKUP_BUCKET/mysql/" ${S3_ENDPOINT_URL:+--endpoint-url "$S3_ENDPOINT_URL"}
aws s3 cp "$FILE.sha256" "$BACKUP_BUCKET/mysql/" ${S3_ENDPOINT_URL:+--endpoint-url "$S3_ENDPOINT_URL"}
rm -f "$FILE" "$FILE.sha256"

# Retention
aws s3 ls "$BACKUP_BUCKET/mysql/" ${S3_ENDPOINT_URL:+--endpoint-url "$S3_ENDPOINT_URL"} | awk '{print $4}' | while read -r f; do
  d=$(echo "$f" | grep -oE '[0-9]{8}' | head -1) || continue
  [ -n "$d" ] && [ "$(date -u -d "$d" +%s)" -lt "$(date -u -d "-${RETENTION_DAYS} days" +%s)" ] && aws s3 rm "$BACKUP_BUCKET/mysql/$f" ${S3_ENDPOINT_URL:+--endpoint-url "$S3_ENDPOINT_URL"}
done
echo "backup ok ${STAMP}"
