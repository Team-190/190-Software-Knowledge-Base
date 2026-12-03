# FRC 190 Training Platform

Backend for the in-browser IDE at [frc190code.com/ide](https://frc190code.com/ide). It runs on the
team's Orange Pi 5 and does four things:

1. **GitHub login.** Only members of the Team-190 org get in; members of the `mentors` team get the
   mentor view.
2. **Per-student repos.** It creates `Team-190/<course-prefix><login>` from the course's template
   repo, keeps a working copy on the Pi, autosaves, commits as the student, and pushes.
3. **Sandboxed builds and simulation.** One Docker container per active student per course, with
   no internet access and limited memory, CPU, and process count.
4. **WebSocket proxies** from the browser to that container: console output, the Driver Station
   (`halsim_ws`), and NetworkTables 4 (for AdvantageScope).

For goals, decisions, status and the roadmap, see [PLAN.md](./PLAN.md).

```
browser ──https/wss──▶ Cloudflare Tunnel ──▶ server (Fastify, :8787) ──docker exec──▶ frc190-<login>-<course>
                                          └─▶ ascope (AdvantageScope Lite, :5808)          (runner image, internal network)
```

## Layout

| Path | What |
| --- | --- |
| `server/` | The Node/TypeScript server. `npm test` runs unit and integration tests (no GitHub or Docker needed). |
| `runner-image/` | Dockerfile for the student sandbox: JDK + a pre-warmed Gradle cache for every course. |
| `advantagescope-lite/build.sh` | Builds AdvantageScope Lite at the tag in `training/toolchain.json`. |
| `docker-compose.yml` | Server + AdvantageScope Lite + Cloudflare Tunnel. |
| `../training/` | Course projects, the WPILib version manifest, and the snapshot/publish tool. |

## First-time setup on the Orange Pi 5

Use Ubuntu/Armbian 24.04 arm64 on **NVMe**, not an SD card: Gradle is I/O heavy. 16 GB RAM is
recommended (expect about 5–6 students building or simulating at once; about half that on 8 GB).

1. **Install Docker.** `curl -fsSL https://get.docker.com | sh`. Note the docker group id:
   `getent group docker | cut -d: -f3`.
2. **Create the workspace directory.** It must be owned by uid 1000, the runner image's user:
   `sudo mkdir -p /srv/frc190/workspaces && sudo chown 1000:1000 /srv/frc190/workspaces`
3. **Create the GitHub OAuth App** (org settings → Developer settings → OAuth Apps).
   Callback: `https://api.frc190code.com/auth/callback`.
4. **Create a GitHub App** on Team-190 with these permissions:
   - Administration: read/write (creates repos)
   - Contents: read/write
   - Members: read

   Webhook URL `https://api.frc190code.com/webhooks/github`, event **push**. Install it on the org,
   then save the private key as `platform/github-app.pem`.
5. **Create the template repos** (private), each ticked as **Template repository**: one per
   `training/*/course.json` `templateRepo` (today: `xrp-training-template`,
   `frc-foundations-template`, and one per robot track: `horse-training-template`, `turnover-training-template`, `doomspiral-training-template`). CI fills them
   (see below), or run `npm run training -- publish xrp` once by hand.
   Robot tracks also need a **private solutions repo** for mentors (`solutionsRepo` in course.json,
   e.g. `horse-training-solutions`): `publish` pushes the finished code there and never to the template.
6. **Create a Cloudflare Tunnel** with these public hostnames:
   - `api.frc190code.com` → `http://server:8787`
   - `ascope.frc190code.com` → `http://ascope:5808`

   The `frc190code.com` DNS zone has to be on Cloudflare. No router port-forwarding is needed.
7. Run `cp .env.example .env` and fill in the values.
8. Build AdvantageScope Lite: `./advantagescope-lite/build.sh`.
9. Pull the runner image: `docker pull ghcr.io/team-190/frc190-training-runner:latest`. CI builds it
   for arm64 on every push to main.
10. Run `docker compose up -d --build`, then `docker compose logs -f server`.

## Updating WPILib

Everything version-related lives in `training/toolchain.json`.

```bash
npm run training -- bump 2027.0.0-beta-1 --year 2027_beta1   # edits the manifest, re-syncs vendordeps, compiles every lesson
```

Fix any compile errors the bump reveals in `training/<course>/`. The lesson pages pull their code from
those same files, so they update too. Then open a PR. On merge, CI:

1. compiles every lesson snapshot,
2. force-pushes fresh snapshots to the template repos,
3. rebuilds the runner image with the new Gradle cache.

Then on the Pi: `docker pull ghcr.io/team-190/frc190-training-runner:latest`.

## Local development (no GitHub, no Docker)

```bash
npm run training -- build                     # generate lesson snapshots (fake GitHub seeds from these)
cd platform/server && npm ci && npm run dev:local
# in another terminal, from the repo root:
TRAINING_API_URL=http://localhost:8787 npm start
```

Open http://localhost:3000/ide and click **Sign in**: dev mode logs you in as `student`, or use
`http://localhost:8787/auth/dev-login?login=<name>` (names starting with `mentor` are mentors).
`RUNNER_MODE=local` runs Gradle directly on your machine **without a sandbox**. It refuses to start
with an `https` API_ORIGIN.

## How student work is kept safe

- The editor writes files after 1 s of no typing. The server commits after 60 s idle, before every
  Build/Simulate, and on **Save checkpoint**, with the student as author
  (`<id>+<login>@users.noreply.github.com`).
- Students also push from WPILib VS Code to run on a real XRP. The push webhook makes the server
  `pull --rebase`. If browser edits conflict, they're pushed to a `web-autosave/<timestamp>` branch,
  the working copy is reset to `main`, and the IDE shows a banner. `main` is never force-pushed.
- Students can only write under `src/`. `build.gradle`, `vendordeps/`, and the gradle wrapper are
  read-only in the IDE, so the toolchain stays under the manifest's control.

## Writing lessons

Lessons must **teach, not hand over answers**, and each robot is split into **many small lessons**
(one method or block each, 5–35 minutes).

**Robot tracks** (`"source": "final-src"` in course.json) start from the robot's complete code. The
code a lesson teaches is wrapped in a student block:

```java
// #student turret-closest Return the equivalent angle nearest the current one.
<the real code>
// #else
// return target;      <- placeholder while it's a TODO (omit #else to throw instead)
// #endstudent
```

- Lesson k's start snapshot stubs every block for lesson k and later (`TODO(<id>): <hint>` plus the
  placeholder), so every snapshot compiles and runs. `npm run training -- check <course>` proves it.
- Block ids are lesson ids from course.json. A course.json lesson has `id`, `doc`, and `unit` (the
  sidebar group). Code shared between robots uses `shared-*` ids, with page text in
  `training/rebuilt_2026/shared-lessons.yml` (listed in course.json `sharedLessons`).
- Page text lives in `training/<course>/lessons.yml` (idea, steps, escalating hints, check, quiz).
  `npm run training -- pages <course>` writes the MDX pages and the overview's lesson table. Pages
  show only the starter view of the code (`<Todo>`), never the solution.
- The finished code goes only to the mentors' `solutionsRepo`.
- Helpers for placing blocks: `training/tools/mark_student.py` (`mark`, `mark_body`, `mark_braced`,
  `mark_stmts`, `mark_parens`, `unmark`). After editing a ported robot's `final-src`, regenerate its
  `port-fixes.patch` (diff from a fresh `port_2k26.py` run) and check the re-port is identical.

**XRP and Foundations** use overlays (`lessons/<id>/files/` replace earlier files, because the code
changes shape between lessons). Overlay files may contain `#student <that lesson>` blocks; that
lesson's start applies its overlay with them stubbed.

## Open items

| Item | Status |
| --- | --- |
| **PathPlanner in the browser.** No official web build. Plan: try `flutter build web` on a fork with file I/O redirected to the workspace API; otherwise stream the arm64 desktop app over noVNC; otherwise a read-only path viewer. | 1-week spike, not started |
| **Toolchain-update PRs to existing student repos** after a WPILib bump (the GitHub App opens a PR that touches only `build.gradle`, `vendordeps/`, and the wrapper). | Not started; new repos are always current |
| **Robot tracks** (one per robot: Horse, Turnover, DoomSpiral, StackUp, Redundancy, Poot), on current GompeiLib (`toolchain.json` `gompeilib`). **Done: Horse** (53 lessons), **Turnover** (97), **DoomSpiral** (79), **StackUp** (42), **Redundancy** (55) and **Poot** (59), all in the student-block format below. Turnover and DoomSpiral are 2k26-Robot-Code ported to 2027 by `tools/port-2k26-robot.sh <track> <robot>` (`tools/port_2k26.py` + `<track>/port-fixes.patch`, reproducible). The 2025 tracks are 2k25-Robot-Code rebuilt on GompeiLib by `tools/port-2k25-robot.sh <track>` (`tools/port_2k25.py` + `<track>/port-fixes.patch`; refresh a patch with `tools/regen-patch.sh <track>`). The old single-mechanism practice courses are in `training/archive/`. | Done |
| **arm64 validation on the Pi.** Everything was tested on x86 Linux. Confirm the runner image builds and `run` works on the RK3588. (The trainings use only WPILib physics sims, so no vendor natives are loaded.) | Needs the hardware |

Roadmap and order of work: [PLAN.md](./PLAN.md#not-started--in-progress). Done since the first draft: AdvantageScope Lite live data (via `advantagescope-lite/nt-url-override.patch`
and the IDE's 📈 button), a websocket Origin check, and a headless-Chrome pass over the IDE.
