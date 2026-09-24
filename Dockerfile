# Production-ready Dockerfile for Rohane's Art Center
FROM node:24-alpine AS runner

WORKDIR /app

# Set production environment
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
ENV CLUSTER=true

# Copy application files
COPY package.json ./
COPY server.js ./
COPY db.js ./
COPY public ./public

# Create data directory for persistent SQLite database
RUN mkdir -p /app/data && chown -R node:node /app

# Switch to non-privileged user for security
USER node

# Expose server port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/api/health || exit 1

# Start server in high-performance cluster mode
CMD ["npm", "run", "start:cluster"]
