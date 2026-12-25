# FRC 190 Training Platform — Plan

This document covers what the training platform is, the decisions behind it, how far along it is, and what's
left. How to run the platform is in [README.md](./README.md). How to write lessons is in
[README.md § Writing lessons](./README.md#writing-lessons).

## Goal

Turn the knowledge base at frc190code.com from reading material into a place where students learn
by writing real robot code:

1. **A built-in IDE.** Students write, build, and simulate code in the browser, and every student's
   work is saved to their own repo in the Team-190 GitHub org.
2. **Lessons that live in this repo.** Lessons are MDX pages, versioned with the code they teach,
   instead of Google Slides decks.
3. **FRC trainings built on 190's real robots** (2025–2026), simulated in the browser, with
   AdvantageScope and PathPlanner.
4. **WPILib 2027 that stays cheap to update.** One manifest controls the version, and CI proves
   every lesson still compiles.

## Teaching rules

These apply to every track and are the main test when reviewing lesson content.

- **Teach, don't hand over answers.** Lesson pages explain the idea and show where the student's
  TODO is. They give hints that get more specific one at a time. They never show the finished code,
  which lives only in a private solutions repo for mentors.
- **Many small lessons.** Each lesson is about one method or one block, taking 5–35 minutes. A
  robot is 50–100 lessons, grouped into units (drive, intake, shooter, commands, ...).
- **Always runnable.** The student's project always contains the whole robot and always builds.
  Unwritten parts are `// TODO(<lesson>)` stubs with a safe placeholder. Every lesson ends with
  something to check in the sim or AdvantageScope.
- **Real code.** Robot tracks are the code the team actually ran, ported to the current toolchain,
  not simplified rewrites.

## Decisions

| Decision | Choice | Why |
| --- | --- | --- |
| IDE | **Real VS Code in the browser (2026-12-12, after CodeRunner, chiefdelphi.com/t/523592).** Each student's sandbox runs code-server with the Red Hat Java and Java debugger extensions plus our own `platform/vscode-extension` (WPILib-named commands, the W button, status bar tools), shown in an iframe on the Docusaurus `/ide` page and proxied over a unix socket per student. The page has three zones (2026-12-15): **lesson \| code \| tools**, with one-click views (Learn, Code, Drive, Tune, Paths) and the Driver Station as a slim bar at the bottom. Tools (AdvantageScope Lite, Elastic, PathPlanner, API docs) are tabs in one column, opened from the page, VS Code's commands and status bar, and by themselves when the sim starts or a path is opened, unless the student closed them. Replaced the custom Monaco IDE of 2026-12-06. | Students learn the real editor they'll use with WPILib, with its terminal, Source Control, refactoring and debugger, and we stop maintaining an imitation. Still fits into the lessons and has no per-seat cost. About 0.4 GiB more RAM per student. |
| Hosting | A dedicated x86-64 server owned by the team, behind a Cloudflare Tunnel | Team-owned hardware, and x86-64 is where everything is tested and where WPILib's desktop sim is best supported (the Orange Pi 5 was dropped). No port forwarding. |
| Control app | **FRC 190 Training Server** (`platform/desktop/`, Flutter, Windows + Linux): start/stop, start at boot, setup, settings and logs. The installers put only the app in the Start menu / applications menu, and nothing on PATH (2026-12-04). | One window instead of terminal commands and a folder of Start-menu shortcuts. Privileged actions go through a helper: pkexec + polkit on Linux, UAC on Windows. |
| Linux install | A `.deb` (`platform/linux/`, amd64) with a systemd service, the app, and its helper (`/usr/lib/frc190-training/frc190-training-ctl`, also usable over SSH), served as a signed apt repo at frc190code.com/apt | `apt upgrade` updates the server and the app; the same off switch as Windows; installs pull the published server image instead of building from a checkout. |
| Windows | The pit computer runs the same stack inside WSL2, installed by one `frc190-training-setup.exe` (turns on Virtual Machine Platform, installs WSL from Microsoft's package, then the `.msi` with the app; `platform/windows/`): a startup task runs `frc190-training.exe` as a hidden non-admin account, with an off switch for events in the app | WSL can't run as a Windows service account, so a startup task stands in for a service. Running inside WSL keeps the Docker sandbox for student code. |
| Login | GitHub login through the training GitHub App (no separate OAuth App). Only Team-190 org members get in, and the `mentors` team gets the mentor view. | Students already need GitHub. One App to set up. |
| Server setup | Install, then a **setup page** the server serves until it's done (the app's Setup page): one click creates the GitHub App from a manifest, one paste saves the tunnel token, and export/import copies a finished setup to another machine | No hand-edited config files or copied keys. |
| Student code | `Team-190/<prefix><login>`, generated from a template repo. Autosave, commits as the student, pushes. | Git is the backup, and mentors can see history. |
| XRP hardware | Runs from the student's laptop (WPILib VS Code, same repo) | WPILib Java runs on the host and talks UDP to the XRP. The server never talks to robots. |
| Toolchain | WPILib 2027 (Java 25, `org.wpilib`, Commands v2). Every version lives in `training/toolchain.json`. | It's what the team will compete on. A bump is one PR. |
| Robot code | One track **per robot**, on current GompeiLib (pinned in `toolchain.json`) | Students learn the library the team uses now. |
| Lesson source | Robot tracks: complete code with `#student` blocks. XRP and Foundations: per-lesson overlays. | Starters are generated, so nothing is hand-maintained per lesson. |
| Old practice courses | Archived in `training/archive/`, unpublished | Each was one big lesson that showed the answer. |

## Architecture

```
Browser (frc190code.com, GitHub Pages)
 ├─ lesson pages (MDX) + IDE page (VS Code iframe + Driver Station, AdvantageScope, PathPlanner, API docs)
 └─ AdvantageScope Lite (iframe)
        │ HTTPS + WebSocket via Cloudflare Tunnel (api.frc190code.com)
x86-64 server — docker compose
 ├─ server (Fastify/TS): auth, repo provisioning (GitHub App), workspace file API, autosave + git,
 │                       two-way sync (push webhook → pull --rebase; conflicts → web-autosave/* branch)
 ├─ one runner container per active student/course: no internet, memory/CPU/pid limits,
 │                       offline Gradle cache, `./gradlew run` with halsim_ws + NT4
 └─ ascope: AdvantageScope Lite, NT4 proxied per student
```

### Content pipeline

```
training/toolchain.json ──▶ build.gradle + vendordeps for every course
training/<course>/        ──▶ npm run training -- build   → per-lesson start snapshots (.generated/)
                          ──▶ npm run training -- check   → compile every snapshot
                          ──▶ npm run training -- pages   → MDX pages + overview tables (robot tracks)
                          ──▶ npm run training -- publish → template repo (starters), solutions repo (finished code)
```

Poot is made from `2k25-Robot-Code` by `training/tools/port-2k25-robot.sh <track>`, which runs
`port_2k25.py` (prune the other robots, rename packages, GompeiLib tunables, convert the Choreo
trajectories to PathPlanner paths), then applies the track's `port-fixes.patch` (the GompeiLib rebuild).
After editing a track's `final-src` by hand, `training/tools/regen-patch.sh <track>` rewrites its
`port-fixes.patch` and checks that the port reproduces `final-src` (2025 and 2026 tracks alike).
`training/tools/sim-smoke.mjs` runs a project headless and fails on exceptions or on mechanisms that
never move (`--expect-change`); `--auto <name>` picks a routine on the auto chooser.

The robot tracks Turnover and DoomSpiral are made from `2k26-Robot-Code` by
`training/tools/port-2k26-robot.sh <track>`. That script runs `port_2k26.py` (package and GompeiLib
renames, Choreo trajectories converted to PathPlanner paths), then applies the track's `port-fixes.patch`. It rebuilds the same output every time, so
when the team's code changes, re-running the port picks the change up.

## Status

### Done

- **Site.** The lesson components (`LessonHeader`, `Exercise`, `Hint`, `Quiz`, `Snippet`/`Todo`),
  the `/ide` page and a navbar login. The training sidebar is generated from each course's
  `course.json`.
- **Server.** Auth, provisioning, the workspace API, autosave and commits, two-way sync, build and
  sim jobs with compiler diagnostics, and WebSocket proxies (console, halsim_ws, NT4). Unit and
  integration tests pass without GitHub or Docker.
- **Runner image, AdvantageScope Lite build, docker-compose, CI.** CI builds the site, checks that
  no `edu.wpi.first` imports remain, compiles every lesson snapshot, and runs the server tests.
- **XRP Java Course.** 13 lessons rewritten from the slide decks into MDX. Lesson starts stub the
  code the lesson teaches, and pages show only scaffolds.
- **FRC Foundations.** 6 lessons: project anatomy, IO layers, commands and triggers, tuning, reading API docs.
- **Robot tracks:**

  | Track | Season | Source | Lessons |
  | --- | --- | --- | --- |
  | Horse | 2026 | `2k26-SystemCore-Alpha` `v3_Horse` | 53 |
  | Turnover | 2026 | `2k26-Robot-Code`, ported | 97 |
  | DoomSpiral | 2026 | `2k26-Robot-Code`, ported | 79 |
  | StackUp | 2025 | `2k25-Robot-Code`, rebuilt on GompeiLib | 42 |
  | Redundancy | 2025 | `2k25-Robot-Code`, rebuilt on GompeiLib | 55 |
  | Poot | 2025 | `2k25-Robot-Code`, rebuilt on GompeiLib | 59 |

  The 2025 robots share 41 lessons (skeleton, drive, robot state, elevator, auto-align, the
  superstructure graph for Poot and Redundancy, funnel/climber/Limelights for Redundancy and StackUp);
  their page text is in `training/reefscape_2025/shared-lessons.yml`. Several 2025 lessons are "find the
  bug" lessons on bugs listed below; the finished code keeps the team's original.

  Turnover and DoomSpiral share 34 lessons on code both robots use (drive, four-bar, intake,
  turret, hood, climber); the page text for these is in `training/rebuilt_2026/shared-lessons.yml`.
- **PathPlanner-only autos (2026-12-19).** Every robot track's autos are Java sequences of PathPlanner
  paths, as in Horse. `training/tools/choreo2pathplanner.py` (run by both porters) turns each Choreo
  trajectory into a `.path` in the `Choreo` folder of the PathPlanner pane. Each path stays within 3 cm of
  the Choreo samples (it adds waypoints until it does), and keeps the Choreo speed limits, stop points
  and events. The 2025 robots' `Drive.followPath` uses PathPlanner's `FollowPathCommand` with the reef
  pose (lesson `reef-path-follow`, which replaces `reef-choreo-follow`). `AutoChooser` and DoomSpiral's
  `BetterAutoChooser` publish a WPILib `Selectable` at `/Autonomous Modes`, which Elastic 2027 can select from.
  ChoreoLib is gone from the toolchain.
- **Verification (2025 tracks).** `npm run training -- check poot redundancy stackup`: 159 snapshots
  compile. `training/tools/sim-smoke.mjs` runs each finished robot headless through an auto and
  teleop and checks the drive, elevator and manipulator actually move; each fully stubbed robot also runs
  without exceptions. Site build and typecheck pass.
- **Verification (last run).** `npm run training -- check` passes: 248 snapshots compile. The site
  build and typecheck pass. The fully stubbed and finished Turnover and DoomSpiral both run teleop
  and auto in sim with no exceptions.

### Not started / in progress

| # | Work | Notes |
| --- | --- | --- |
| 1 | ~~Create the GitHub repos~~ | **Done 2026-12-04**: the 8 template and 6 solutions repos exist (empty until CI or `publish` fills them). The Cloudflare tunnel `frc190-training` exists with both routes. Both GHCR packages are public (checked). **Installed on the pit computer (2026-12-08)**, set up through its setup page. |
| 2 | ~~Load test on the server~~ | **Done 2026-12-09 on the pit computer** (`server/src/loadtest.ts`; run it from the app's Setup tab → **Open the load test**, or `frc190-training-ctl load-test` on Linux). WSL's default cap (half the RAM, 7.76 GiB) failed 6 students on memory alone. Each student uses about 1.1 GiB on average and up to 1.8 GiB with a language server. With **Memory limit 20GB** and **`MAX_CONCURRENT_BUILDS=4`**, 6 Horse students passed: 62% of host RAM still free, 0.2 sim overruns/min, warm builds 4.2 s p50 / 26 s p95, sims start in 31 s. The machine has only 4 cores, so CPU is now the limit (peak load 10): warm-build p95 is close to the 30 s threshold. **Plan on about 6 students at once on the pit computer.** For more, use a bigger Linux server. See README → Load test. |
| 3 | ~~2025 tracks~~ | **Done** (see the table above). Ports: `training/tools/port-2k25-robot.sh <track>`; after editing a `final-src`, run `training/tools/regen-patch.sh <track>` (Poot first: Redundancy reuses Poot's rebuild and StackUp reuses Redundancy's). |
| 4 | ~~PathPlanner in the browser~~ | **Spike done 2026-12-07: go** ([PATHPLANNER_SPIKE.md](./PATHPLANNER_SPIKE.md)). PathPlanner's Flutter app builds for the web with a small patch (`platform/pathplanner-web/`), runs as an IDE tool pane on an in-memory file system filled by the IDE, and saves edits through the workspace API. CI builds it into the site at `/pathplanner/`. Fallback fonts are self-hosted (2026-12-09: `build.sh` mirrors all 170 into `/pathplanner/fonts/`, ~9 MB, so the pane works with no internet). Left: watch a sim auto follow an edited path, test Firefox. |
| 5 | ~~Toolchain-update PRs~~ | **Done 2026-12-06** (`platform/server/src/toolchain-updates.ts`): `publish` pushes a `toolchain` branch + `.frc190/toolchain.json` stamp; the server opens one PR per outdated student repo (on the template's push webhook, at startup, or `POST /api/mentor/toolchain-updates`), and students apply it from the IDE. **Pull requests: write** has been added to the App. **Tested on real GitHub 2026-12-10**: a mentor run opened the PR, the IDE showed the notification, and **Apply** merged it. On the way we fixed a race where the notification never appeared: the server now tells an open IDE when it finds an update PR, and the IDE re-reads its status whenever its console connects. Mentor status is read at sign-in, so a newly added mentor must sign out and back in. |
| 6 | **Track overview pages** | Add robot photos and CAD screenshots from the team. |
| 7 | ~~Test the Windows installer on the pit computer~~ | **Done 2026-12-09**: the [windows/HARDWARE_TEST.md](./windows/HARDWARE_TEST.md) checklist passed on the pit computer (WSL import, start at boot, setup page through localhost, UAC prompts, no console windows, Start/Stop/Setup, update). Follow-ups from that run, in the desktop app: an **Open log folder** button on Logs; start at boot looked like it needed two clicks because a status poll already in flight showed the old value, so actions now keep a progress bar up until a fresh status shows the change; a progress bar with what's happening now shows at the top of every page. |
| 7b | ~~Test the Linux install on a real server~~ | **Done 2026-12-10** (user confirmed): the `.deb` from the signed apt repo, the systemd service, `frc190-training setup`, `frc190-training-ctl` and memory use with language servers all checked out. |
| 8 | **Guided-first lessons and built-in API docs** | **In progress (2026-12-05).** Done: the API docs pipeline (`apidocs`, in CI), `/api`, the **📖 API docs** header button and drawer on every page, the `/api/how-to` scripted lookup demos, `<Api>`/`<FindIt>`, the IDE Docs tab, one lesson format with fading guidance (`steps`), Foundations lesson 6 *Reading API Docs*, and the **Horse pilot**. Next: review Horse with students, adjust, then rewrite steps in Turnover, DoomSpiral, Poot, Redundancy and StackUp. Full plan: [GUIDED_LESSONS_PLAN.md](./GUIDED_LESSONS_PLAN.md) (its skill catalog was removed on 2026-12-17; see #12). |
| 9 | ~~IDE round 2~~ | **Done 2026-12-07**: real WPILib 2026 icon; Java IntelliSense through Eclipse JDT LS per open project (`server/src/lsp.ts`, `src/components/training/ide/lsp.ts`, pinned in `toolchain.json` → `jdtls`); VS Code-like Java coloring (own Monarch grammar + semantic tokens); no editor-title Simulate button (F5 / WPILib commands, like real VS Code); project switching (File → Open Recent, Ctrl+R, Explorer header, Welcome page at `/ide`); the team's real robot repos (`training/team-repos.json`) open on a `students/<login>` branch. Fixed on the way: switching from an editable tab to an already-loaded read-only tab wrote the read-only file's text into the editable one. Library classes now open as real source (2026-12-09): GompeiLib publishes a `-sources.jar` (`training/shared/gradle/sources-jar.init.gradle`), and the runner image's cache warm-up also caches every library's sources (`download-sources.init.gradle`); verified offline with JDT LS on Horse (decompiled before, source after, existing caches included). Re-run on the pit computer 2026-12-10 with language servers (6 Horse students): a sandbox peaks at 1.3 GiB of its 2.5 GiB limit, all six together at 6.9 GiB, and the host keeps 61% of its RAM free. |

| 10 | **Automatic updates** | **Built 2026-12-10, not yet run on the pit computer.** The server's own supervisor (`start.sh`; on Windows also `frc190-training.exe run`) checks every 2 min for new images and releases, warns the IDE (15 s countdown, then back to the knowledge base), saves every open workspace on shutdown, and installs by itself (`frc190svc` is now an admin). The IDE shows the running versions (`/api/version`). Sign-in now requires a GitHub profile Name; the Welcome page has Sign Out and ← Knowledge Base. |
| 11 | **Real VS Code (code-server)** | **Built 2026-12-13, not yet on the pit computer.** Replaces the Monaco IDE and the hand-made LSP bridge (`lsp.ts` on both sides, removed). Gate spike passed in headless Chrome: code-server behind the proxy in an iframe, "Java: Ready" with 0 problems on Horse final (Lombok, GompeiLib, AdvantageKit), 1.7 GiB with the sim. Local end-to-end: lesson link opens the file, F5 simulates and the page opens DS + AdvantageScope, edits made in VS Code autosave and push, Debug starts JDWP. GitHub tokens are no longer stored in `.git/config` (students have a terminal). Left: Firefox, a team repo, a breakpoint hit by hand, the load test, the sandbox-to-sandbox isolation check (TESTING.md). |
| 12 | **Hands-on lessons** | **Built 2026-12-15, visuals redone 2026-12-17, waiting for students to try it.** From feedback that pages were text-dense, tools clunky to switch between, and lessons cut off from the IDE. Done: the three-zone IDE page with views, Elastic, the lesson beside the code with links both ways (Show in my code, Open lesson above each TODO); 105 runnable snippets in the docs (Java compiled in the browser, checked in CI); a visual made for each of the 53 Horse lessons and 6 Foundations lessons, with step-by-step tuning simulators where Horse uses closed loops. These replaced two rounds of shared widgets and pictures that were hard to follow; the nine widget engines, the picture kit and the skill catalog are gone (README → Writing lessons). Next, after the review: XRP, Turnover, DoomSpiral, Poot, Redundancy, StackUp. DoomSpiral's `BetterAutoChooser` now publishes a `Selectable` that Elastic 2027 can select from (fixed 2026-12-19). |
| 13 | **PathPlanner autos, AdvantageScope visuals, per-lesson tests** | **In progress (approved 2026-12-18).** (1) **Done 2026-12-19**: every robot's autos are PathPlanner (see Done above). (0) Spike done 2026-12-19 ([ADVANTAGESCOPE_EMBED_SPIKE.md](./ADVANTAGESCOPE_EMBED_SPIKE.md)): it worked, but lesson pages don't use it (see 3). (2) **Per-lesson tests for all 53 Horse lessons built 2026-12-19, waiting for review**: JUnit tests tagged per lesson in the student repo, `npm run training -- tests` in CI (earlier lessons pass, this one fails), and **Check my lesson** in VS Code and the lesson pane, which records passes in `.frc190/progress.json` (README "Writing lessons"). (3) **Changed 2026-12-19: AdvantageScope stays out of the lesson pages** (the visuals keep their drawings). Instead each lesson with code to write has its own layout for the IDE's AdvantageScope pane (`training/<course>/ascope/`, README "Writing lessons"); all of Horse's are built (unit 1 checked live in a stand-in IDE; the rest checked against the keys `final` publishes in sim), waiting for review. To reach the student's code, Horse got small seams: the container builds each subsystem in a static `real…()`/`sim…()` method, lesson 10 is two helpers, lesson 29 is `hubDistance(...)`. Turnover and DoomSpiral: tests for their first 33 lessons (setup, drive, controls, four-bar, intake, hood) built 2026-12-19, with the same kind of seams (`modeFor`, `addDataReceivers`, static `real…`/`sim…` builders in the container, `shapeStick`/`shapeTurn` in the shared `DriveCommands`), kept in `port-fixes.patch`; their layouts aren't written yet. Next: the rest of the 2026 tracks, then the 2025 ones, after review. |
| 14 | **Mentors' student-progress page** | **Built 2026-12-21, not yet on a real server.** `/mentor` on the site (linked from the IDE's Welcome page and account menu for mentors only): every student's progress, active time, failed builds and checks, and who may need help; per student a 4-week activity heatmap, each lesson's time, checks, hints and quiz answers, a full timeline of everything they did, a replay of their files as they typed them, and their server log; a per-course "where students get stuck" view. Recorded per student in `<WORKSPACES_DIR>/.logs/activity` (`server/src/activity.ts`, summaries in `mentor.ts`) from the server (builds, checks, sims, commits, sign-ins), VS Code (`vscode-extension/src/activity.ts`: edits with 10 s file snapshots, files viewed, problems, terminal commands, debug, its own commands) and the IDE page (`ide/activity.ts`: every click with position, lesson pages with time and scroll depth, hints, quiz and Find it answers, copying, tools, Driver Station). Kept `ACTIVITY_RETENTION_DAYS` (180). Mentors only: the server re-checks the mentor team every 5 min. Students see a notice that mentors can see their activity. Tested with server tests and a local run (real builds and checks, the page in headless Chrome); the VS Code side was tested through its socket only, since there's no local code-server. |
| 15 | **Journey test, per-student data** | **Built 2026-12-24, not yet on a real server.** A browser test of the whole student journey gates the server image, and the site deploy now runs the site's own checks. Mentors can download or delete one student's recorded activity. The journey test found and we fixed: a signed-out student's lesson link lost its file, and Stop left the page thinking the simulator was running. |

What's built but not yet tested for real is tracked in [TESTING.md](./TESTING.md).

Suggested order: #8 once the Horse pilot is reviewed. #1, #2, #4, #5 and #7 are done.

## Adding a robot track (checklist)

1. **Port** the robot onto the current toolchain and GompeiLib, then make the port reproducible: a
   script plus `port-fixes.patch`.
2. **Write `course.json`:** `source: final-src`, `templateRepo`, `solutionsRepo`, and lessons with
   `id`, `doc` and `unit`.
3. **Mark the code** with `// #student <id> <hint>` blocks, using the helpers in
   `training/tools/mark_student.py`. Aim for one method or one block per lesson. Give each block a
   placeholder that keeps the robot running.
4. **Write the page text** in `lessons.yml`: the idea, steps, hints that build up one at a time, a
   check, and a quiz. Never include the answer.
5. Run `npm run training -- pages <track>`, then `check <track>`. Smoke-test the fully stubbed and
   finished robot in sim (`FRC190_PLATFORM_SIM=1 ./gradlew run`).
6. Add the track to `sidebars.ts` (`robotTrack(...)`) and `TRAINING_OVERVIEW.mdx`. The server finds
   every `training/*/course.json` by itself.

## Risks

| Risk | Mitigation |
| --- | --- |
| WPILib 2027 is still alpha or beta and its APIs change | Use one manifest and compile every snapshot in CI, so a bump shows every break in one PR. |
| 2027 `Rotation2d` wraps to (−180°, 180°] | Mechanisms that pass 180° use `Angle`: Turnover's turret and four-bar. Fixing the climber needs a GompeiLib `Arm` change (see below). |
| Server capacity | One Gradle daemon per active student, reaped when idle, plus a global build queue and SSD storage. Load-tested 2026-12-09: the pit computer handles 6 students at a 20 GB WSL memory limit and 4 builds at once. Its 4 cores are the next limit, so plan on about 6 students at once there. Re-run on 2026-12-10: 6 students pass at `MAX_CONCURRENT_BUILDS` 2, 4 and 6, with warm builds at 16–21 s p95, and 6 builds at once gives the fastest sim start (26 s). Re-run the load test before a bigger session. |
| Lessons drift from the team's code | Ports are reproducible, so re-run and fix the patch. |

## Known issues in the source robot code

These are bugs in the team's code that turned up while porting, not bugs in the platform. They are
noted here, not filed upstream.

- **GompeiLib `Arm`** uses `Rotation2d`, so the DoomSpiral climber's 455° goal wraps.
- **Swank (DoomSpiral):**
  - `checkBumpAngle` uses `&&` where it needs `||`, so it is never true. The lesson asks students
    to find this bug.
  - `checkBumpPosition` compares a Y position with `oppHubCenter`, which is an X line.
  - Swank is never constructed.
- **DoomSpiral `ShotCalculator`** is unused, so it has no lessons.
- **Turnover sim:** the tunnel-bottom roller uses a non-sim IO.
- **Command names:** some are wrong or duplicated. The bottom paddles reuse the top-paddle names,
  `xkeys-b9` is named `xkeys-b10-true`, and Horse has a duplicated `operator-leftTrigger-false`.
- **Turnover rotation lock:** it is active while the shoot button is *not* held. Confirm this is
  intended.
- **GompeiLib `ArmIOSim`** passes gains to `ArmFeedforward` as (kS, kV, kA, kG), but WPILib's order
  is (kS, kG, kV, kA), so in sim kV acts as kG. It also stops the arm at its min/max angles, so it
  can't simulate a continuous arm; Poot's manipulator has its own sim IO for that.
- **GompeiLib `CameraGompeiVision`:** the tx/ty corner loop indexes with the frame counter `i`
  instead of the corner counter `j`, so corner data is wrong on a real robot.
- **GompeiLib `GenericRoller`** exposes no position, so Poot's climber winch (which ends a climb at
  -400 rad) stays team IO.
- **2025 robots on WPILib 2027 (`2k25-Robot-Code` main):** the Choreo trajectories are schema v1 and
  the 2027 ChoreoLib only loads v3, so no 2025 auto loads. Moot in training: the porter converts every
  trajectory to a PathPlanner path (`training/tools/choreo2pathplanner.py`) and no track uses ChoreoLib.
- **Poot:**
  - Intake sim builds `ArmFeedforward(kS, kA, kV, kA)`.
  - Climber sim drives one `DCMotorSim` with both the winch and roller voltage, so the roller
    overwrites the winch.
  - `V3_PootManipulator.setSlot()` is never called, so the arm always runs the empty-arm gains.
  - The cameras load the AndyMark field, but `Vision` was given the welded field.
- **Redundancy and StackUp:**
  - The shared climber and funnel open their motors on `TunerConstantsV1_StackUp.kCANBus` on every
    robot. The porter uses the robot's own drive CAN bus (the same "Drive" CANivore).
  - StackUp has no trajectory folder on main: it was lost when `deploy/` was split per robot. Its
    A-D paths are identical to Redundancy's, so the port uses those (`port.json` `deployFrom`).
  - StackUp loads its trajectories while its container is built, before `Robot` points Choreo at
    `deploy/<robot>/choreo`, so none load. Moot in training: its autos load PathPlanner paths.
  - Redundancy's `algaeArmAtGoal()` has no `Math.abs`, so the arm counts as at its goal whenever
    it is below it.
  - Redundancy's manipulator sim builds `ArmFeedforward(kS, kV, ...)`, in the wrong order.
- **Reef auto-align (all 2025 robots):** the coral align rotates the measured speed by the *algae*
  setpoint's angle (copy-paste); it's a find-the-bug lesson.
- **Shared 2025 climber `climberReady()`:** compares `redundantSwitchOne` with itself twice, so the
  redundancy logic never works; a find-the-bug lesson.
- **Redundancy `getEdgeCommand`:** `(from != STOW_UP || from != BARGE)` is always true (should be `&&`).
- **GompeiLib `GenericRoller`** reports no velocity or acceleration either, so Redundancy's
  manipulator roller (which detects algae from them) and StackUp's manipulator (which counts roller
  turns) stay team IO.
- **Browser Driver Station** sent no alliance station, so autos that flip by alliance (Poot's
  routines) never started. It now sends blue 1.
