# ----------------------------
# STAGE 1 — BUILD (Optimized for size)
# ----------------------------
FROM node:20-alpine AS builder

WORKDIR /app

# Build arguments for environment configuration
ARG REACT_APP_BACKEND_URL
ARG REACT_APP_ENV=production

ENV REACT_APP_BACKEND_URL=${REACT_APP_BACKEND_URL}
ENV REACT_APP_ENV=${REACT_APP_ENV}
ENV NODE_ENV=production
ENV GENERATE_SOURCEMAP=false

# Copy only dependency files first (cache optimization)
COPY package.json yarn.lock ./

# Install dependencies with frozen lockfile and clean cache
RUN yarn install --frozen-lockfile --production=false && \
    yarn cache clean

# Copy source
COPY . .

# Build production assets
RUN yarn build

# ----------------------------
# STAGE 2 — PRODUCTION (Minimal)
# ----------------------------
FROM nginx:alpine

# Remove default nginx config and any default content
RUN rm -rf /usr/share/nginx/html/* && \
    rm -f /etc/nginx/conf.d/default.conf

# Create non-root user for security
RUN addgroup -g 1001 -S appgroup && \
    adduser -u 1001 -S appuser -G appgroup

# Copy built app from builder stage
COPY --from=builder --chown=appuser:appgroup /app/build /usr/share/nginx/html

# Copy custom nginx config for non-root operation
COPY nginx/nginx.conf /etc/nginx/nginx.conf

# Ensure /tmp directory exists and has proper permissions for nginx temp files
RUN mkdir -p /tmp/client_temp /tmp/proxy_temp /tmp/fastcgi_temp /tmp/uwsgi_temp /tmp/scgi_temp && \
    chown -R appuser:appgroup /tmp && \
    chmod -R 755 /tmp

# Set proper permissions for nginx directories
RUN chmod -R 755 /usr/share/nginx/html && \
    chown -R appuser:appgroup /var/cache/nginx && \
    chown -R appuser:appgroup /var/log/nginx && \
    chown -R appuser:appgroup /etc/nginx/conf.d

# Switch to non-root user
USER appuser

EXPOSE 3000

CMD ["nginx", "-g", "daemon off;"]