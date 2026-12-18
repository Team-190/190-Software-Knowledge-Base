# Still to test

Features that are built but have not been tried for real yet. Tick an item off when it passes, and
note anything that broke. Last updated 2026-12-15.

## Pit computer

- [x] **Automatic updates** (PLAN #10)
  - [x] The server notices a new image or release within about 2 minutes.
  - [x] An open IDE shows the 15-second countdown, then goes back to the knowledge base.
  - [x] Every open workspace is saved before shutdown.
  - [x] The Windows launcher installs the new release silently (`--auto`, which needs `frc190svc` as
        an admin with RunLevel HighestAvailable).
  - [x] After the restart, the IDE status bar shows the new versions (`/api/version`).
- [x] **Sign-in without a GitHub profile Name** is refused (`?error=no-name`). The Welcome page's
      Sign Out and ← Knowledge Base buttons work.
- [x] **Encrypted settings export/import** from the setup page moves a working setup to another
      machine.

## IDE and PathPlanner

- [x] **A sim auto follows an edited path.** Change a path in the PathPlanner pane, save it, run the
      auto in sim, and watch the robot follow the new path.
- [x] **Firefox.** The whole IDE works in Firefox, including the PathPlanner pane, the
      AdvantageScope pane and IntelliSense. So far it has only been tested in Chrome.
- [x] **Team robot repos.** A student opens 2k26-Robot-Code, 2k26-SystemCore-Alpha or
      2k25-Robot-Code on a `students/<login>` branch, then simulates it with `RobotConfig.ROBOT` set
      to a `*_SIM` type.
- [x] **Toolchain-update PR after an auto-update deploy.** Apply works after a new server version is
      deployed.

## VS Code in the browser (PLAN #11)

- [ ] **Firefox and Chrome through the tunnel.** `/ide` shows VS Code; typing, Ctrl+P, the command
  palette, the terminal and the Java extension's webviews (Java Projects, Gradle) all work.
- [ ] **A breakpoint hits.** WPILib: Debug Robot Code on Horse, a breakpoint in `robotPeriodic`
  stops the program; Continue and Stop work, and stopping the debugger stops the sim.
- [ ] **A team repo** (2k26-Robot-Code on JDK 17) imports offline with no false errors and simulates.
- [ ] **No token in the workspace.** In the VS Code terminal, `cat .git/config` shows a plain URL,
  and `git push` from Source Control still reaches GitHub through the next sync.
- [ ] **Sandboxes can't reach each other's VS Code.** From student A's terminal,
  `curl -m 5 http://<student B's container name>:8080/` and any other port fail; nothing listens
  on TCP in a sandbox except the sim.
- [ ] **Load test** with 6 Horse students: sandbox peak against `RUNNER_MEMORY`, warm-build p95,
  compared with 2026-12-10 (1.3 GiB peak, 6.9 GiB total).

## Hands-on lessons (PLAN #12)

Checked locally in headless Chrome and Firefox, at 1366×768 too.

- [ ] **On the pit computer**: update it, then open Elastic, AdvantageScope and the Driver Station
  during a sim through the tunnel. Elastic connects and can pick an auto.
- [ ] **Load test** again, with Elastic open for each student.
- [ ] **Safari** (or an iPad): a runnable snippet runs. If the browser is too old, it's a normal code block.
- [ ] **A school laptop**: the first Run of a snippet takes less than 10 s, later ones less than 2 s.
- [ ] **CI**: the playground compiler builds on GitHub, and the second run uses the cache.

## With students

- [ ] **Hands-on lessons, before the other tracks get them.** Which lesson
      visuals don't help? Can they follow a tuner's "Step by step" tab? Do they find the lesson and
      tools without help?
- [ ] **Tuners on a phone and a touch laptop**: the gain boxes and the graph work by touch.

- [ ] **A full run by a real student.** Sign in, create the repo, open a lesson, edit, build,
      simulate, and commit/push. The load test is scripted, so a real student hasn't done the whole
      flow yet.
- [ ] **Horse pilot review** (PLAN #8). Students go through the guided Horse lessons, including the
      steps that fade out, the 📖 API docs button and drawer, and the IDE Docs tab. This review comes
      before guided steps get added to the other tracks.
- [ ] **XRP on real hardware.** A student pulls their XRP repo to a computer with WPILib installed and
      runs it on the robot. Check that the 180° starting heading assumption is right.

## Done

- Load test, with and without language servers (PLAN #2, #9).
- Windows installer hardware checklist (PLAN #7, [windows/HARDWARE_TEST.md](./windows/HARDWARE_TEST.md)).
- Linux install on a real server (PLAN #7b).
- Toolchain-update PRs on real GitHub (PLAN #5).
- GitHub repos, the Cloudflare tunnel, and the GHCR packages (PLAN #1).
