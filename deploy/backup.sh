#!/usr/bin/env bash
# Nightly snapshot of the settings database, taken on the Pi.
set -euo pipefail

DB="${TRIADS_DB_PATH:-/home/julian_jelfs/triad-trainer/backend/triads.db}"
DEST="${TRIADS_BACKUP_DIR:-/home/julian_jelfs/triads-backups}"
KEEP=14

mkdir -p "$DEST"
out="$DEST/triads-$(date +%Y%m%d-%H%M%S).db"

# SQLite's online backup API copies a consistent snapshot while uvicorn keeps serving.
# `cp` would catch a half-written page and give us a file that only looks like a backup.
python3 - "$DB" "$out" <<'PY'
import sqlite3
import sys

src, dst = sys.argv[1], sys.argv[2]
source = sqlite3.connect(f"file:{src}?mode=ro", uri=True)
target = sqlite3.connect(dst)
with target:
    source.backup(target)

state = target.execute("PRAGMA integrity_check").fetchone()[0]
tables = target.execute("select count(*) from sqlite_master where type='table'").fetchone()[0]
target.close()
source.close()

if state != "ok":
    raise SystemExit(f"integrity check failed: {state}")
if tables == 0:
    raise SystemExit("backup holds no tables")
print(f"backed up {tables} tables")
PY

echo "wrote $out ($(du -h "$out" | cut -f1))"

# Exit-test takes never change once written, so copying the new ones is enough.
# They sit under the backup directory, so the laptop's pull takes them too.
TAKES="${TRIADS_RECORDINGS_DIR:-/home/julian_jelfs/triad-trainer/backend/recordings}"
if [ -d "$TAKES" ]; then
  mkdir -p "$DEST/recordings"
  cp -n "$TAKES"/*.wav "$DEST/recordings/" 2>/dev/null || true
  echo "keeping $(ls -1 "$DEST"/recordings/*.wav 2>/dev/null | wc -l | tr -d ' ') takes in $DEST/recordings"
fi
ls -1t "$DEST"/triads-*.db 2>/dev/null | tail -n +$((KEEP + 1)) | xargs -r rm -f
echo "keeping $(ls -1 "$DEST"/triads-*.db 2>/dev/null | wc -l | tr -d ' ') backups in $DEST"
