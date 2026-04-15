#!/bin/sh
# =============================================================================
# HoloForge Backend Entrypoint — BUG-001 FIX
# Runtime safety net: ensures storage dirs exist and are writable on every start.
# This runs as the FIRST thing when the container starts, before uvicorn.
# =============================================================================

set -e

echo "[HOLOFORGE] ========================================="
echo "[HOLOFORGE] Starting HoloForge Backend..."
echo "[HOLOFORGE] ========================================="

# Resolve storage root — fallback to /app/storage if env var not set
STORAGE_ROOT="${STORAGE_ROOT:-/app/storage}"

echo "[HOLOFORGE] Checking storage at: $STORAGE_ROOT"

# Create each subdirectory if it doesn't exist, then verify write access
for dir in \
    "$STORAGE_ROOT/uploads" \
    "$STORAGE_ROOT/videos" \
    "$STORAGE_ROOT/exports"
do
    if [ ! -d "$dir" ]; then
        echo "[HOLOFORGE] Creating missing directory: $dir"
        mkdir -p "$dir" || {
            echo "[HOLOFORGE] ERROR: Cannot create $dir — check volume permissions"
            exit 1
        }
    fi

    chmod 755 "$dir" 2>/dev/null || true

    # Write test
    TESTFILE="$dir/.startup_write_test_$$"
    if touch "$TESTFILE" 2>/dev/null; then
        rm -f "$TESTFILE"
        echo "[HOLOFORGE] OK (writable): $dir"
    else
        echo "[HOLOFORGE] ERROR: Cannot write to $dir"
        echo "[HOLOFORGE] Run: docker exec <container> ls -la $dir"
        exit 1
    fi
done

echo "[HOLOFORGE] All storage directories verified."
echo "[HOLOFORGE] Starting application: $@"
echo "[HOLOFORGE] ========================================="

# Hand off to the actual command (uvicorn)
exec "$@"
