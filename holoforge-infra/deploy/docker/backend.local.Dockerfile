FROM python:3.11-slim-bookworm

LABEL maintainer="holoforge-platform"
LABEL image.purpose="local-development"
LABEL image.service="backend"

ARG DEBIAN_FRONTEND=noninteractive

ENV LANG=C.UTF-8 \
    LC_ALL=C.UTF-8 \
    TZ=UTC \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

# ─────────────────────────────────────────────
# System Dependencies
# ─────────────────────────────────────────────
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    libgl1 \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender1 \
    curl \
    wget \
    ca-certificates \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/* /tmp/* /var/tmp/*

RUN ffmpeg -version && echo "✓ FFmpeg installed successfully"

# ─────────────────────────────────────────────
# App Setup
# ─────────────────────────────────────────────
WORKDIR /app

COPY backend/requirements.txt /tmp/requirements.txt

RUN pip install --upgrade pip setuptools wheel \
    && pip install -r /tmp/requirements.txt \
    && rm /tmp/requirements.txt

# ─────────────────────────────────────────────
# Security: Non-root user
# ─────────────────────────────────────────────
RUN addgroup --system appgroup && adduser --system --ingroup appgroup appuser

# ── STORAGE SETUP (BUG-001 FIX) ────────────────────────────────
RUN mkdir -p /app/storage/uploads \
    /app/storage/videos \
    /app/storage/exports \
    && chmod -R 755 /app/storage \
    && chown -R appuser:appgroup /app/storage
# ────────────────────────────────────────────────────────────────

RUN chown -R appuser:appgroup /app
USER appuser

# ─────────────────────────────────────────────
# Ports
# ─────────────────────────────────────────────
EXPOSE 8000
EXPOSE 5678

# ─────────────────────────────────────────────
# Healthcheck
# ─────────────────────────────────────────────
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
CMD curl -f http://localhost:8000/api/health || exit 1

CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8000", "--reload", "--reload-dir", "/app/app"]
