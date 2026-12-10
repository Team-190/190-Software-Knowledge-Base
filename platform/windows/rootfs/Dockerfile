# The WSL2 distro the Windows installer ships (imported as "FRC190Training"): Ubuntu + Docker, plus
# the same docker-compose stack the Linux server runs. Built and exported to a .tar by
# platform/windows/build.sh, from a staging folder it fills (not the repo root: .dockerignore keeps
# the AdvantageScope build out of the repo-root context). Images are pulled from ghcr.io on start.
FROM ubuntu:24.04
RUN apt-get update \
 && apt-get install -y --no-install-recommends docker.io docker-compose-v2 iptables ca-certificates procps curl \
 && rm -rf /var/lib/apt/lists/*
# No systemd (start.sh runs dockerd), no Windows interop (Linux processes can't launch Windows
# programs), root by default. /mnt/c stays mounted so start.sh can read the config folder.
RUN printf '[boot]\nsystemd=false\n[interop]\nenabled=false\nappendWindowsPath=false\n[user]\ndefault=root\n' > /etc/wsl.conf
COPY docker-compose.yml /opt/frc190/platform/docker-compose.yml
COPY ascope-dist /opt/frc190/platform/advantagescope-lite/dist
COPY start.sh stop.sh check-images.sh restart-notice.sh /opt/frc190/platform/
RUN chmod +x /opt/frc190/platform/*.sh
