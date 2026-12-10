# Still to test

Features that are built but have not been tried for real yet. Tick an item off when it passes, and
note anything that broke. Last updated 2026-12-10.

## Pit computer

- [ ] **Automatic updates** (PLAN #10)
  - [ ] The server notices a new image or release within about 2 minutes.
  - [ ] An open IDE shows the 15-second countdown, then goes back to the knowledge base.
  - [ ] Every open workspace is saved before shutdown.
  - [ ] The Windows launcher installs the new release silently (`--auto`, which needs `frc190svc` as
        an admin with RunLevel HighestAvailable).
  - [ ] After the restart, the IDE status bar shows the new versions (`/api/version`).
- [ ] **Sign-in without a GitHub profile Name** is refused (`?error=no-name`). The Welcome page's
      Sign Out and ← Knowledge Base buttons work.
- [ ] **Encrypted settings export/import** from the setup page moves a working setup to another
      machine.

## IDE and PathPlanner

- [ ] **A sim auto follows an edited path.** Change a path in the PathPlanner pane, save it, run the
      auto in sim, and watch the robot follow the new path.
- [ ] **Firefox.** The whole IDE works in Firefox, including the PathPlanner pane, the
      AdvantageScope pane and IntelliSense. So far it has only been tested in Chrome.
- [ ] **Team robot repos.** A student opens 2k26-Robot-Code, 2k26-SystemCore-Alpha or
      2k25-Robot-Code on a `students/<login>` branch, then simulates it with `RobotConfig.ROBOT` set
      to a `*_SIM` type.
- [ ] **Toolchain-update PR after an auto-update deploy.** Apply works after a new server version is
      deployed.

## With students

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
