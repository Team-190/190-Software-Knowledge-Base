# Training server. Build from the repo root:
#   docker build -f platform/server/Dockerfile -t frc190-training-server .
FROM node:22-bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends git ca-certificates \
 && rm -rf /var/lib/apt/lists/*
# The docker CLI only (the host's daemon runs the containers). Not Debian's docker.io: bookworm
# ships 20.10, whose API 1.41 current daemons refuse ("client version 1.41 is too old"; the
# Windows distro's Ubuntu dockerd does). A current CLI negotiates down to older daemons.
COPY --from=docker:28-cli /usr/local/bin/docker /usr/local/bin/docker
WORKDIR /app/platform/server
COPY platform/server/package.json platform/server/package-lock.json ./
RUN npm ci
COPY platform/server/tsconfig.json ./
COPY platform/server/src ./src
RUN npx tsc -p tsconfig.json && npm prune --omit=dev
# course.json files: which courses exist and their template repos. team-repos.json: the team's
# robot repos students can open in the IDE.
COPY training /app/training-src
RUN find /app/training-src -mindepth 2 -maxdepth 2 -name course.json -exec sh -c 'd=/app/training/$(basename $(dirname "$1")); mkdir -p "$d"; cp "$1" "$d/"' _ {} \; \
 && cp /app/training-src/team-repos.json /app/training/ \
 && rm -rf /app/training-src
ENV TRAINING_DIR=/app/training NODE_ENV=production
# The build, for GET /api/version (the IDE's status bar). CI passes 1.0.<run> and the commit.
ARG VERSION=dev
ARG GIT_SHA=
ENV FRC190_SERVER_VERSION=$VERSION FRC190_SERVER_SHA=$GIT_SHA
LABEL org.opencontainers.image.version=$VERSION org.opencontainers.image.revision=$GIT_SHA
USER 1000:1000
CMD ["node", "dist/index.js"]
