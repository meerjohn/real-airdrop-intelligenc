#!/bin/sh
# Database backup. Usage: DATABASE_URL=postgresql://... scripts/backup.sh [folder]
# Restore into an EMPTY database: pg_restore --no-owner -d "$TARGET_URL" file.dump
# Uploaded files are in object storage and are not part of this backup.
set -eu
umask 077
: "${DATABASE_URL:?Set DATABASE_URL}"
dir=${1:-backups}
mkdir -p "$dir"
file="$dir/db-$(date -u +%Y%m%dT%H%M%SZ).dump"
pg_dump --format=custom --no-owner --file="$file" "$DATABASE_URL"
echo "$file"
