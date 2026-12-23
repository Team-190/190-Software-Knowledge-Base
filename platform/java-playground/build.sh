#!/usr/bin/env bash
# The Java playground's compiler and practice kit, into platform/java-playground/dist. The site
# serves it at /playground/ and runnable snippets (```java run) load it on their first Run
# (src/components/playground). Everything happens in the student's browser; no server is involved.
#
#   compiler.wasm, *.bin   javac (OpenJDK 25) and TeaVM, compiled to WebAssembly by teavm-javac, at
#                          the commit pinned in training/toolchain.json.
#   basics.jar             the launcher and Scanner (kit/frc190), for every snippet.
#   robot.jar              WPILib's own commands, controllers, geometry and units, at the pinned
#                          WPILib version, with the classes that talk to hardware replaced by
#                          kit/org, plus a practice motor and clock. For snippets that import them.
#   compile.js, run.js     the two web workers (web/).
#
# Needs: git, JDK 25 (JAVA_HOME or java on PATH), curl, python3, node. A first build takes a few minutes.
# Usage: platform/java-playground/build.sh [--kit]     # then copy dist/ to static/playground/
#        --kit   rebuild only the jars and workers, keeping the compiler that's in dist/
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo_root="$(cd "$here/../.." && pwd)"
work="$here/.work"
dist="$here/dist"
pin() { node -p "require('$repo_root/training/toolchain.json').$1"; }
# WPILib's version is the courses' (the training-templates submodule).
course_pin() { node -p "require('$repo_root/training/templates/toolchain.json').$1"; }
mkdir -p "$work" "$dist"

if [ "${1:-}" != "--kit" ]; then
  commit="$(pin playground.commit)"
  src="$work/teavm-javac"
  if [ ! -d "$src/.git" ]; then
    git init -q "$src"
    git -C "$src" remote add origin "https://github.com/$(pin playground.repo).git"
  fi
  git -C "$src" fetch -q --depth 1 origin "$commit"
  git -C "$src" checkout -q -f "$commit"
  (cd "$src" && ./gradlew --no-daemon -q :compiler:createDist)
  rm -rf "$work/compiler"
  mkdir "$work/compiler"
  python3 -I -m zipfile -e "$src/compiler/build/distributions/dist.zip" "$work/compiler"
  for f in compiler.wasm compiler.wasm-runtime.js compile-classlib-teavm.bin runtime-classlib-teavm.bin; do
    cp "$work/compiler/$f" "$dist/$f"
  done
fi

# The kit: WPILib's published classes (already pinned for the trainings) under our stand-ins.
wpilib="$(course_pin wpilib.version)"
jars="$work/wpilib-$wpilib"
mkdir -p "$jars"
for part in commandsv2 wpimath wpilibj wpiunits wpiutil telemetry tunables; do
  jar="$jars/$part.jar"
  [ -s "$jar" ] || { curl -fsSL --retry 3 -o "$jar.part" \
    "https://frcmaven.wpi.edu/artifactory/release/org/wpilib/$part/$part-java/$wpilib/$part-java-$wpilib.jar" && mv "$jar.part" "$jar"; }
done
rm -rf "$work/basics" "$work/robot"
mkdir -p "$work/basics" "$work/robot"
javac --release 25 -d "$work/basics" "$here/kit/frc190/practice/Launcher.java" "$here/kit/frc190/practice/Scanner.java" "$here/kit/frc190/practice/InputMismatchException.java"
python3 -I "$here/kit.py" "$jars" "$work/robot" "$work/generated"
mapfile -t sources < <(find "$here/kit" "$work/generated" -name '*.java' ! -name Launcher.java ! -name Scanner.java ! -name InputMismatchException.java)
javac --release 25 -nowarn -d "$work/robot" -cp "$(printf '%s:' "$jars"/*.jar)" "${sources[@]}"
jar --create --file "$dist/basics.jar" --date 2026-01-01T00:00:00Z -C "$work/basics" .
jar --create --file "$dist/robot.jar" --date 2026-01-01T00:00:00Z -C "$work/robot" .

cp "$here"/web/*.js "$here/NOTICE.txt" "$dist/"
echo "Built $dist ($(du -sh "$dist" | cut -f1)): $(ls "$dist" | tr '\n' ' ')"
