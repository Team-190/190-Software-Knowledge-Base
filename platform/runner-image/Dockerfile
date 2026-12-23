# Sandbox image for building and simulating student robot code on the training server.
# Build from the repo root after generating the lesson snapshots and GompeiLib:
#   npm run training -- gompeilib && npm run training -- build
#   docker build -f platform/runner-image/Dockerfile -t ghcr.io/team-190/frc190-training-runner .
#
# JDK_VERSION comes from training/templates/toolchain.json (wpilib.java) and the CODE_SERVER_* / JAVA_EXT_* /
# JAVA_DEBUG_EXT_* args from training/toolchain.json "vscode" block; CI passes them as build args (the defaults below
# must match).
ARG JDK_VERSION=25

# The IDE's own VS Code extension (platform/vscode-extension): WPILib-style Simulate/Build/Debug and
# the tool panes, talking to the training server.
FROM node:22-bookworm-slim AS vscode-extension
WORKDIR /ext
COPY platform/vscode-extension/package.json platform/vscode-extension/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY platform/vscode-extension/ ./
RUN npm run package

# The team robot repos students can open (training/team-repos.json), as "id repo java simTask"
# lines the shell below can read.
FROM node:22-bookworm-slim AS team-repos
COPY training/team-repos.json /tmp/team-repos.json
RUN node -e "for (const r of require('/tmp/team-repos.json').repos) console.log([r.id, r.repo, r.java, r.simTask].join(' '))" > /team-repos.txt

# Team repos still on WPILib 2025/2026 run Gradle 8, which can't run on the toolchain's JDK.
FROM eclipse-temurin:17-jdk-noble AS jdk17

FROM eclipse-temurin:${JDK_VERSION}-jdk-noble
ARG CODE_SERVER_VERSION=4.150.0
ARG CODE_SERVER_SHA256=d3f85e164e984c41c763fe15583a3c12644849fa353f10a04c48e96a5a4ff210
ARG JAVA_EXT_VERSION=1.60.2026121108
ARG JAVA_EXT_SHA256=2ad1c6ab7fd29d9f2b5eeaf067ebd5fa7d7ee2d70ea7574c878a6a90edf031eb
ARG JAVA_DEBUG_EXT_VERSION=0.60.0
ARG JAVA_DEBUG_EXT_SHA256=f09ebe358a7b08b3c17b21b8d8207b0649acad120eb6f1604dc4f15379f59d66
# What this image is, for the server's GET /api/version (the IDE's status bar). CI passes them.
ARG VERSION=dev
ARG GIT_SHA=
ARG DEPS_HASH=
ARG WPILIB_VERSION=
LABEL org.opencontainers.image.version=$VERSION org.opencontainers.image.revision=$GIT_SHA \
      frc190.deps=$DEPS_HASH frc190.wpilib=$WPILIB_VERSION

# git: the GompeiLib courses' build.gradle stamps the build with gversion, which runs git.
RUN apt-get update \
 && apt-get install -y --no-install-recommends procps ca-certificates git curl \
 && rm -rf /var/lib/apt/lists/*

COPY --from=jdk17 /opt/java/openjdk /opt/jdk17

# Matches the owner of the workspace directories on the host (see platform/README.md). bash, not
# useradd's default /bin/sh: VS Code's terminal opens the login shell, and Ubuntu's ~/.bashrc gives
# it a colored prompt, colored ls/grep, completion and history (and VS Code's shell integration).
RUN userdel -r ubuntu 2>/dev/null || true; useradd -m -s /bin/bash -u 1000 runner
USER runner
ENV GRADLE_USER_HOME=/home/runner/.gradle \
    GRADLE_OPTS="-Xmx512m -Dorg.gradle.daemon.idletimeout=900000" \
    JAVA_TOOL_OPTIONS="-XX:+UseSerialGC -XX:MaxRAMPercentage=40"
# The pinned GompeiLib, as a local Maven repo every build sees (the sandbox has no internet, so
# it can't reach frc190code.com/maven).
COPY --chown=runner:runner training/templates/.generated/maven /opt/frc190/maven
COPY --chown=runner:runner training/templates/shared/gradle/local-maven.init.gradle /home/runner/.gradle/init.d/frc190-local-maven.gradle
# Headless sim + halsim_ws for repos that don't handle FRC190_PLATFORM_SIM themselves (team repos).
COPY --chown=runner:runner platform/runner-image/gradle/platform-sim.init.gradle /home/runner/.gradle/init.d/frc190-platform-sim.gradle
# Keeps the language server's import from seeing a build's generated sources twice (see the file).
COPY --chown=runner:runner platform/runner-image/gradle/ide.init.gradle /home/runner/.gradle/init.d/frc190-ide.gradle
# `build` without the robot-side (SystemCore/roboRIO) libraries a deploy needs (see the file): the
# warm-up below doesn't cache them, so ./gradlew build in the terminal works offline.
COPY --chown=runner:runner platform/runner-image/gradle/skip-deploy-deps.init.gradle /home/runner/.gradle/init.d/frc190-skip-deploy-deps.gradle
ENV FRC190_LOCAL_MAVEN=/opt/frc190/maven

# Pre-warm the Gradle cache with every course's final snapshot so student containers can build
# with --offline (they have no internet). Running the sim (`run`) briefly also pulls the sim natives,
# and `test` pulls JUnit and its launcher for Check my lesson (tracks without tests just compile them).
# spotlessApply pulls the formatter students' builds run (these copies aren't git repos, so it formats
# everything here; in a student repo it only formats what they changed).
# frc190DownloadSources also caches each library's -sources.jar, which the language server attaches
# so students can open WPILib, vendor and GompeiLib classes as real code (not decompiled).
# retry: these downloads hit many vendors' Maven servers, and one brief outage would fail the build.
COPY --chown=runner:runner platform/runner-image/gradle/download-sources.init.gradle /tmp/download-sources.init.gradle
COPY --chown=runner:runner training/templates/.generated /tmp/warm
RUN set -e; retry() { "$@" || { sleep 20; "$@"; } || { sleep 60; "$@"; }; }; \
    for d in /tmp/warm/*/final; do \
      cd "$d"; \
      retry ./gradlew --no-daemon --console=plain -I /tmp/download-sources.init.gradle compileJava frc190DownloadSources; \
      FRC190_PLATFORM_SIM=1 timeout 180 ./gradlew --no-daemon --console=plain run || true; \
      ./gradlew --no-daemon --console=plain test || true; \
      retry ./gradlew --no-daemon --console=plain spotlessApply; \
    done; \
    rm -rf /tmp/warm

# The same for the team's robot repos (their default branch as of this build): their Gradle
# wrapper, WPILib, vendor libraries and sim natives, and with `build` whatever else their own build
# pulls in (tests' native libraries, formatters, ...) so ./gradlew build works in the terminal. The
# weekly CI rebuild picks up new dependencies; a student branch that adds one won't build until then.
COPY --from=team-repos /team-repos.txt /tmp/team-repos.txt
RUN set -e; retry() { "$@" || { sleep 20; "$@"; } || { sleep 60; "$@"; }; }; \
    while read -r id repo java simTask; do \
      [ -n "$id" ] || continue; \
      git clone --quiet --depth 1 "https://github.com/$repo.git" "/tmp/team/$id"; \
      cd "/tmp/team/$id"; \
      if [ "$java" = 17 ]; then export JAVA_HOME=/opt/jdk17; else export JAVA_HOME=/opt/java/openjdk; fi; \
      retry ./gradlew --no-daemon --console=plain -I /tmp/download-sources.init.gradle compileJava frc190DownloadSources; \
      FRC190_PLATFORM_SIM=1 timeout 240 ./gradlew --no-daemon --console=plain "$simTask" || true; \
      ./gradlew --no-daemon --console=plain build || true; \
    done < /tmp/team-repos.txt; \
    rm -rf /tmp/team /tmp/download-sources.init.gradle

# ---- the IDE: real VS Code (code-server) with the Java extensions, all offline ----------------
# Last, so changing them doesn't redo the Gradle warm-up above in a local build. The server starts
# code-server as the container's command (server/src/runner.ts) on a unix socket it proxies to the
# browser; extensions live in /opt/code-server/extensions, which students can't change.
USER root
RUN set -e; \
    curl -fsSL -o /tmp/cs.tgz "https://github.com/coder/code-server/releases/download/v${CODE_SERVER_VERSION}/code-server-${CODE_SERVER_VERSION}-linux-amd64.tar.gz"; \
    echo "${CODE_SERVER_SHA256}  /tmp/cs.tgz" | sha256sum -c -; \
    mkdir -p /opt/code-server/extensions; tar xzf /tmp/cs.tgz --no-same-owner --strip-components=1 -C /opt/code-server; rm /tmp/cs.tgz; \
    curl -fsSL -o /tmp/java.vsix "https://open-vsx.org/api/redhat/java/linux-x64/${JAVA_EXT_VERSION}/file/redhat.java-${JAVA_EXT_VERSION}@linux-x64.vsix"; \
    echo "${JAVA_EXT_SHA256}  /tmp/java.vsix" | sha256sum -c -; \
    curl -fsSL -o /tmp/java-debug.vsix "https://open-vsx.org/api/vscjava/vscode-java-debug/${JAVA_DEBUG_EXT_VERSION}/file/vscjava.vscode-java-debug-${JAVA_DEBUG_EXT_VERSION}.vsix"; \
    echo "${JAVA_DEBUG_EXT_SHA256}  /tmp/java-debug.vsix" | sha256sum -c -; \
    chmod 644 /tmp/*.vsix; chown runner:runner /opt/code-server/extensions
COPY --from=vscode-extension /ext/frc190-training.vsix /tmp/frc190-training.vsix
USER runner
RUN set -e; for v in /tmp/java.vsix /tmp/java-debug.vsix /tmp/frc190-training.vsix; do \
      /opt/code-server/bin/code-server --extensions-dir /opt/code-server/extensions --user-data-dir /tmp/cs-data --install-extension "$v"; \
    done; \
    rm -rf /tmp/cs-data
USER root
RUN rm -f /tmp/*.vsix && chown -R root:root /opt/code-server/extensions && chmod -R a+rX,go-w /opt/code-server/extensions
USER runner
# The load test starts the Java extension's own JDT LS with this (server/src/loadtest.ts): no
# browser, so no VS Code window to start it the normal way.
COPY platform/runner-image/jdtls-launch.sh /opt/frc190/jdtls-launch.sh
# Every build offline from here on, also ./gradlew typed in the IDE's terminal (the warm-up above
# needed the network).
COPY --chown=runner:runner platform/runner-image/gradle/offline.init.gradle /home/runner/.gradle/init.d/frc190-offline.gradle
# VS Code's settings and the Java extension's caches, per student and project (mounted by the server).
RUN mkdir -p /home/runner/.local/share/code-server

WORKDIR /workspace
CMD ["sleep", "infinity"]
