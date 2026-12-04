# Sandbox image for building and simulating student robot code on the training server.
# Build from the repo root after generating the lesson snapshots and GompeiLib:
#   npm run training -- gompeilib && npm run training -- build
#   docker build -f platform/runner-image/Dockerfile -t ghcr.io/team-190/frc190-training-runner .
#
# JDK_VERSION comes from training/toolchain.json (wpilib.java); CI passes it as a build arg.
ARG JDK_VERSION=25
FROM eclipse-temurin:${JDK_VERSION}-jdk-noble

# git: the GompeiLib courses' build.gradle stamps the build with gversion, which runs git.
RUN apt-get update \
 && apt-get install -y --no-install-recommends procps ca-certificates git \
 && rm -rf /var/lib/apt/lists/*

# Matches the owner of the workspace directories on the host (see platform/README.md).
RUN userdel -r ubuntu 2>/dev/null || true; useradd -m -u 1000 runner
USER runner
ENV GRADLE_USER_HOME=/home/runner/.gradle \
    GRADLE_OPTS="-Xmx512m -Dorg.gradle.daemon.idletimeout=900000" \
    JAVA_TOOL_OPTIONS="-XX:+UseSerialGC -XX:MaxRAMPercentage=40"

# The pinned GompeiLib, as a local Maven repo every build sees (the sandbox has no internet, so
# it can't reach frc190code.com/maven).
COPY --chown=runner:runner training/.generated/maven /opt/frc190/maven
COPY --chown=runner:runner training/shared/gradle/local-maven.init.gradle /home/runner/.gradle/init.d/frc190-local-maven.gradle
ENV FRC190_LOCAL_MAVEN=/opt/frc190/maven

# Pre-warm the Gradle cache with every course's final snapshot so student containers can build
# with --offline (they have no internet). Running the sim (`run`) briefly also pulls the sim natives.
COPY --chown=runner:runner training/.generated /tmp/warm
RUN set -e; for d in /tmp/warm/*/final; do \
      cd "$d"; \
      ./gradlew --no-daemon --console=plain compileJava; \
      FRC190_PLATFORM_SIM=1 timeout 180 ./gradlew --no-daemon --console=plain run || true; \
    done; \
    rm -rf /tmp/warm

WORKDIR /workspace
CMD ["sleep", "infinity"]
