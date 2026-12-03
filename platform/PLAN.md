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
3. **FRC trainings built on 190's real robots** (2024–2026), simulated in the browser, with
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
| IDE | A custom Monaco IDE built into the Docusaurus site (`/ide` and the **Open in the IDE** buttons) | Fits into the lessons. No per-seat cost. |
| Hosting | The team's Orange Pi 5, behind a Cloudflare Tunnel | Team-owned hardware. No port forwarding. |
| Login | GitHub OAuth. Only Team-190 org members get in, and the `mentors` team gets the mentor view. | Students already need GitHub. |
| Student code | `Team-190/<prefix><login>`, generated from a template repo. Autosave, commits as the student, pushes. | Git is the backup, and mentors can see history. |
| XRP hardware | Runs from the student's laptop (WPILib VS Code, same repo) | WPILib Java runs on the host and talks UDP to the XRP. The Pi never talks to robots. |
| Toolchain | WPILib 2027 (Java 25, `org.wpilib`, Commands v2). Every version lives in `training/toolchain.json`. | It's what the team will compete on. A bump is one PR. |
| Robot code | One track **per robot**, on current GompeiLib (pinned in `toolchain.json`) | Students learn the library the team uses now. |
| Lesson source | Robot tracks: complete code with `#student` blocks. XRP and Foundations: per-lesson overlays. | Starters are generated, so nothing is hand-maintained per lesson. |
| Old practice courses | Archived in `training/archive/`, unpublished | Each was one big lesson that showed the answer. |

## Architecture

```
Browser (frc190code.com, GitHub Pages)
 ├─ lesson pages (MDX) + IDE (Monaco, file tree, console, web Driver Station)
 └─ AdvantageScope Lite (iframe)
        │ HTTPS + WebSocket via Cloudflare Tunnel (api.frc190code.com)
Orange Pi 5 — docker compose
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

The robot tracks Turnover and DoomSpiral are made from `2k26-Robot-Code` by
`training/tools/port-2k26-robot.sh`. That script runs `port_2k26.py` (package and GompeiLib
renames), then applies the track's `port-fixes.patch`. It rebuilds the same output every time, so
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
- **FRC Foundations.** 5 lessons: project anatomy, IO layers, commands and triggers, tuning.
- **Robot tracks:**

  | Track | Season | Source | Lessons |
  | --- | --- | --- | --- |
  | Horse | 2026 | `2k26-SystemCore-Alpha` `v3_Horse` | 53 |
  | Turnover | 2026 | `2k26-Robot-Code`, ported | 97 |
  | DoomSpiral | 2026 | `2k26-Robot-Code`, ported | 79 |

  Turnover and DoomSpiral share 34 lessons on code both robots use (drive, four-bar, intake,
  turret, hood, climber); the page text for these is in `training/rebuilt_2026/shared-lessons.yml`.
- **Verification (last run).** `npm run training -- check` passes: 248 snapshots compile. The site
  build and typecheck pass. The fully stubbed and finished Turnover and DoomSpiral both run teleop
  and auto in sim with no exceptions.

### Not started / in progress

| # | Work | Notes |
| --- | --- | --- |
| 1 | **Create the GitHub repos** | Templates: `xrp-training-template`, `frc-foundations-template`, `horse-`, `turnover-`, `doomspiral-training-template`. Private solutions repos: `horse-`, `turnover-`, `doomspiral-training-solutions`. Then the GitHub App and OAuth App (README § First-time setup). |
| 2 | **arm64 validation on the Pi** | Everything so far is tested on x86 Linux. Build the runner image and `./gradlew run` on the RK3588, then load-test about 6 students building and simulating at once. |
| 3 | **2025 tracks: Poot, Redundancy, StackUp** | Needs a 2025 porter (`2k25-SystemCore-Alpha` is on alpha-2 with `edu.wpi.first` packages) to bring it to the manifest version and current GompeiLib. Then mark it with `#student` blocks and write the lessons. The superstructure state graph, elevator profiling and reef auto-align will need careful small-lesson splitting. |
| 4 | **2024 tracks: Whiplash, Snapback** | `2k24-Robot-Code` is on the 2025 libraries, so it needs a full port: packages, Commands v2, Java 25, GompeiLib. Shared lessons go in a `training/crescendo_2024/shared-lessons.yml`. |
| 5 | **PathPlanner in the browser** | A 1-week spike. Try `flutter build web` on a fork with file I/O redirected to the workspace API. If that fails, stream the arm64 desktop app over noVNC. If that fails, build a read-only path viewer. |
| 6 | **Toolchain-update PRs** | After a WPILib bump, the GitHub App opens a PR on existing student repos that touches only `build.gradle`, `vendordeps/` and the wrapper. New repos are always current. |
| 7 | **Track overview pages** | Add robot photos and CAD screenshots from the team. |

Suggested order: 1 → 2 (makes the existing tracks usable) → 3 → 5 → 4 → 6.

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
| Orange Pi capacity | One Gradle daemon per active student, reaped when idle, plus a global build queue and NVMe storage. Still needs a load test. |
| Vendor natives on arm64 | Trainings simulate with WPILib physics sims only, so vendor natives are never loaded in sim. |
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
