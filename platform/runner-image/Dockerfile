# Sandbox image for building and simulating student robot code on the training server.
# Build from the repo root after generating the lesson snapshots and GompeiLib:
#   npm run training -- gompeilib && npm run training -- build
#   docker build -f platform/runner-image/Dockerfile -t ghcr.io/team-190/frc190-training-runner .
#
# JDK_VERSION comes from training/toolchain.json (wpilib.java) and the JDTLS_* args from its
# "jdtls" block; CI passes them as build args (the defaults below must match).
ARG JDK_VERSION=25

# The team robot repos students can open (training/team-repos.json), as "id repo java simTask"
# lines the shell below can read.
FROM node:22-bookworm-slim AS team-repos
COPY training/team-repos.json /tmp/team-repos.json
RUN node -e "for (const r of require('/tmp/team-repos.json').repos) console.log([r.id, r.repo, r.java, r.simTask].join(' '))" > /team-repos.txt

# Team repos still on WPILib 2025/2026 run Gradle 8, which can't run on the toolchain's JDK.
FROM eclipse-temurin:17-jdk-noble AS jdk17

FROM eclipse-temurin:${JDK_VERSION}-jdk-noble
ARG JDTLS_VERSION=1.63.0
ARG JDTLS_BUILD=202610191322
ARG JDTLS_SHA256=b1f2abe0b3cccb462cf64fb4a5587c7d09df60cf8be7748b152cbd89d018bdc4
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

# Eclipse JDT LS: the web IDE's Java IntelliSense, one per open project (server/src/lsp.ts).
RUN set -e; f="jdt-language-server-${JDTLS_VERSION}-${JDTLS_BUILD}.tar.gz"; \
    curl -fsSL -o "/tmp/$f" "https://download.eclipse.org/jdtls/milestones/${JDTLS_VERSION}/$f"; \
    echo "${JDTLS_SHA256}  /tmp/$f" | sha256sum -c -; \
    mkdir -p /opt/jdtls; tar xzf "/tmp/$f" --no-same-owner -C /opt/jdtls; rm "/tmp/$f"
COPY platform/runner-image/jdtls-launch.sh /opt/jdtls/launch.sh

# Matches the owner of the workspace directories on the host (see platform/README.md).
RUN userdel -r ubuntu 2>/dev/null || true; useradd -m -u 1000 runner
USER runner
ENV GRADLE_USER_HOME=/home/runner/.gradle \
    GRADLE_OPTS="-Xmx512m -Dorg.gradle.daemon.idletimeout=900000" \
    JAVA_TOOL_OPTIONS="-XX:+UseSerialGC -XX:MaxRAMPercentage=40"
# The language server's cache is mounted here per project; make it the runner's, not root's.
RUN mkdir -p /home/runner/.jdtls

# The pinned GompeiLib, as a local Maven repo every build sees (the sandbox has no internet, so
# it can't reach frc190code.com/maven).
COPY --chown=runner:runner training/.generated/maven /opt/frc190/maven
COPY --chown=runner:runner training/shared/gradle/local-maven.init.gradle /home/runner/.gradle/init.d/frc190-local-maven.gradle
# Headless sim + halsim_ws for repos that don't handle FRC190_PLATFORM_SIM themselves (team repos).
COPY --chown=runner:runner training/shared/gradle/platform-sim.init.gradle /home/runner/.gradle/init.d/frc190-platform-sim.gradle
# Keeps the language server's import from seeing a build's generated sources twice (see the file).
COPY --chown=runner:runner training/shared/gradle/ide.init.gradle /home/runner/.gradle/init.d/frc190-ide.gradle
ENV FRC190_LOCAL_MAVEN=/opt/frc190/maven

# Pre-warm the Gradle cache with every course's final snapshot so student containers can build
# with --offline (they have no internet). Running the sim (`run`) briefly also pulls the sim natives.
# frc190DownloadSources also caches each library's -sources.jar, which the language server attaches
# so students can open WPILib, vendor and GompeiLib classes as real code (not decompiled).
COPY --chown=runner:runner training/shared/gradle/download-sources.init.gradle /tmp/download-sources.init.gradle
COPY --chown=runner:runner training/.generated /tmp/warm
RUN set -e; for d in /tmp/warm/*/final; do \
      cd "$d"; \
      ./gradlew --no-daemon --console=plain -I /tmp/download-sources.init.gradle compileJava frc190DownloadSources; \
      FRC190_PLATFORM_SIM=1 timeout 180 ./gradlew --no-daemon --console=plain run || true; \
    done; \
    rm -rf /tmp/warm

# The same for the team's robot repos (their default branch as of this build): their Gradle
# wrapper, WPILib, vendor libraries and sim natives. The weekly CI rebuild picks up new
# dependencies; a student branch that adds one won't build until then.
COPY --from=team-repos /team-repos.txt /tmp/team-repos.txt
RUN set -e; while read -r id repo java simTask; do \
      [ -n "$id" ] || continue; \
      git clone --quiet --depth 1 "https://github.com/$repo.git" "/tmp/team/$id"; \
      cd "/tmp/team/$id"; \
      if [ "$java" = 17 ]; then export JAVA_HOME=/opt/jdk17; else export JAVA_HOME=/opt/java/openjdk; fi; \
      ./gradlew --no-daemon --console=plain -I /tmp/download-sources.init.gradle compileJava frc190DownloadSources; \
      FRC190_PLATFORM_SIM=1 timeout 240 ./gradlew --no-daemon --console=plain "$simTask" || true; \
    done < /tmp/team-repos.txt; \
    rm -rf /tmp/team /tmp/download-sources.init.gradle

WORKDIR /workspace
CMD ["sleep", "infinity"]
