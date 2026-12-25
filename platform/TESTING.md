# Still to test

Features that are built but have not been tried for real yet. Tick an item off when it passes, and
note anything that broke. Last updated 2026-12-24.
The basic journey (sign in, lesson, edit, check, simulate, mentor page) is tested in CI by `platform/e2e`.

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

## Check my lesson (PLAN #13)

`npm run training -- tests horse` checks the tests themselves, and the student journey test
(`platform/e2e`, in CI) fails and passes lesson 01 in the IDE. These still need the real server.

- [ ] `.frc190/progress.json` is committed and pushed with the next autosave, and the ✓ is still
  there after reopening the project (and on another computer).
- [ ] A compile error: Check my lesson says to fix it first and the squiggles show where.
- [ ] From VS Code: the status bar button and the lens above a TODO pick the right lesson.
- [ ] A new runner image runs the tests offline (JUnit is in its Gradle cache).
- [ ] Horse's controls lessons (43–48) press buttons on simulated controllers inside the test. Check
  that a student's own Driver Station joystick doesn't confuse a running check.
- [ ] How long Check my lesson takes on the pit computer for lesson 53 (it builds the whole robot).
- [ ] Turnover/DoomSpiral `shared-hood-sim` runs a simulated TalonFX on its own wall clock (about 2 s,
  with sleeps). Check it isn't flaky on a loaded runner.
- [ ] The four-bar coupler and follower tests compare with angles measured from `final`. If a robot's
  linkage constants change, re-measure them (`FourBarAngles.MEASURED`).

## AdvantageScope layouts per lesson (PLAN #13)

Checked with a stand-in IDE page, the rebuilt Lite and Horse's unit 1 sim; not yet in the real IDE.

- [ ] Open Horse lesson 03 in the IDE, then AdvantageScope: it shows the "Loop" tab, in
  AdvantageKit mode (`RealOutputs` at the top of the tree).
- [ ] Move the pane to lesson 04: the layout changes. Rearrange it, reload: the arrangement stays.
- [ ] Horse 05–53 layouts (written from `final`'s key list, never opened in AdvantageScope): each one
  opens with no "missing key" and no empty tab. Most likely to need fixing: the Swerve tabs (rotation
  from `/Drive/Gyro/YawPosition`) and the hood graphs (`.../Hood/Position/value`, a struct field).
- [ ] Deploy: the ascope service runs the rebuilt dist (ide-layout.patch), and the site's origin is
  accepted (`frc190code.com` framing `ascope.frc190code.com`).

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
