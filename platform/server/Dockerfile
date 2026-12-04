# Training server. Build from the repo root:
#   docker build -f platform/server/Dockerfile -t frc190-training-server .
FROM node:22-bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends git docker.io ca-certificates \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app/platform/server
COPY platform/server/package.json platform/server/package-lock.json ./
RUN npm ci
COPY platform/server/tsconfig.json ./
COPY platform/server/src ./src
RUN npx tsc -p tsconfig.json && npm prune --omit=dev
# course.json files: which courses exist and their template repos.
COPY training /app/training-src
RUN find /app/training-src -name course.json -exec sh -c 'd=/app/training/$(basename $(dirname "$1")); mkdir -p "$d"; cp "$1" "$d/"' _ {} \; && rm -rf /app/training-src
ENV TRAINING_DIR=/app/training NODE_ENV=production
USER 1000:1000
CMD ["node", "dist/index.js"]
