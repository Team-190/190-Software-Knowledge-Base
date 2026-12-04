"""Writes the compose file the installers ship (Linux .deb, Windows WSL distro):
platform/docker-compose.yml without the server's `build:` section (installs have no repo checkout;
the server image is pulled from ghcr.io instead).
  python3 make-compose.py <in> <out>"""
import re, sys
src = open(sys.argv[1]).read()
out = re.sub(r'\n    build:\n(      .*\n)+', '\n', src)
assert 'build:' not in out, 'unexpected build section left'
open(sys.argv[2], 'w').write('# Generated from platform/docker-compose.yml by make-compose.py. Do not edit.\n' + out)
