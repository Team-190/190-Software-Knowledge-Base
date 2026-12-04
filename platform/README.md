# FRC 190 Training Platform

Backend for the in-browser IDE at [frc190code.com/ide](https://frc190code.com/ide). It runs on the
team's dedicated x86-64 server and does four things:

1. **GitHub login.** Only members of the Team-190 org get in; members of the `mentors` team get the
   mentor view.
2. **Per-student repos.** It creates `Team-190/<course-prefix><login>` from the course's template
   repo, keeps a working copy on the server, autosaves, commits as the student, and pushes.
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
| `linux/` | The Linux package (`.deb`): systemd service, the `frc190-training` command, the apt repo scripts. |
| `stack/` | `start.sh` / `stop.sh`: bring the compose stack up and down. Shared by the Linux package and the Windows WSL distro. |
| `branding/` | The server logo and the icons made from it (`make-icons.sh`): the `.exe`, `.msi`, and `.deb` all use them. |
| `windows/` | The Windows installer: `frc190-training.exe` (launcher, Go), the WSL2 distro (`rootfs/`), and the `.msi` (`installer/`). |
| `../training/` | Course projects, the WPILib version manifest, and the snapshot/publish tool. |

## First-time setup on the server

Use a dedicated x86-64 machine with Ubuntu 24.04 on an **SSD**: Gradle is I/O heavy. RAM is the main
limit: each active student's sandbox runs a Gradle daemon and the sim, so plan on roughly 1.5–2 GB per
student building or simulating at once (16 GB for about 6–8, 32 GB for more), and set
`MAX_CONCURRENT_BUILDS` to about the number of CPU cores. It needs internet access but no open ports:
the Cloudflare Tunnel connects outward.

1. **Install Docker.** `sudo apt install docker.io docker-compose-v2`, or Docker's own packages
   (`curl -fsSL https://get.docker.com | sh`). Use normal (rootful) Docker, not rootless Docker:
   rootless mode remaps user ids, so the sandbox user (uid 1000) can't write the student workspaces.
2. **Install the package.** Either add the apt repo, so `sudo apt upgrade` keeps it updated:
   ```sh
   sudo curl -fsSLo /usr/share/keyrings/frc190-training.gpg https://frc190code.com/apt/frc190-training.gpg
   echo "deb [signed-by=/usr/share/keyrings/frc190-training.gpg] https://frc190code.com/apt ./" \
     | sudo tee /etc/apt/sources.list.d/frc190-training.list
   sudo apt update && sudo apt install frc190-training
   ```
   or download the `.deb` (the `frc190-training-deb` artifact of a "Training platform" workflow
   run) and `sudo apt install ./frc190-training_*.deb`. A `.deb` built on main adds the apt repo
   itself. The server starts right away (on at boot from now on) and serves its setup page.
3. **Open the setup page:** `sudo frc190-training setup` prints its link (with a one-time code;
   from another computer on the same network use the LAN address it prints). On it:
   - **Create the GitHub App.** One click sends you to GitHub with everything filled in (permissions,
     webhook, login callback); confirm, then install it on Team-190. You need to be an org owner.
     The App also signs students in, so there's no separate OAuth App.
   - **Paste the Cloudflare Tunnel token.** The tunnel (`frc190-training`, under Networking →
     Tunnels in the Cloudflare dashboard) already exists with its two routes:
     `api.frc190code.com` → `http://server:8787` and `ascope.frc190code.com` → `http://ascope:5808`.
     Copy the **Tunnel token** from its page.

   The page shows each step turning green; it's done when it says "All set".

That's it. Settings live in `/var/lib/frc190-training` (only root and the server can read it); nothing
goes in a file by hand. `/etc/frc190-training/.env` holds optional overrides (`sudo frc190-training
config`).

**A second machine** (the pit computer, or a replacement server): on the first one's setup page,
**Export setup** with a passphrase; on the new one, install, open its setup page and **Import setup**.
It reuses the same GitHub App and tunnel, so run only one at a time.

**One-time, team-wide** (already done unless noted): the template and solutions repos exist in
Team-190 (one per `templateRepo` / `solutionsRepo` in `training/*/course.json`; CI fills them, or
`npm run training -- publish <course>`), and the `frc190-training-server` and
`frc190-training-runner` packages must be **public** (GitHub → Team-190 → Packages → Package
settings) so servers can pull them.

| Command | Does |
| --- | --- |
| `frc190-training stop` / `start` | Stop or start it now (a stop also removes every student sandbox). |
| `frc190-training disable` / `enable` | Stop it and keep it off after reboots, or undo that. |
| `frc190-training setup` | Print the setup page's link. |
| `frc190-training status`, `logs`, `config` | Running? Set up? Starts at boot? Follow its output; edit the optional `.env`. |

**Updating:** `sudo apt upgrade` (or install a newer `.deb`). It stops the service, replaces the
files, and starts it again; a `disable` is kept. New server and runner images are pulled every time
it starts. **Removing:** `sudo apt remove frc190-training` keeps `/etc/frc190-training`;
`sudo apt purge frc190-training` also deletes the setup (`/var/lib/frc190-training`) and the
workspaces (student work is on GitHub; the GitHub App stays on GitHub too).

CI tests the package on every push and pull request: it installs it on the runner and checks the
service, the stack coming up (`/healthz`, AdvantageScope, the sandbox network), the off switch,
restart after a crash, upgrading from an older version, remove and purge
(`platform/linux/test-deb.sh`).

**The apt repo** (frc190code.com/apt) is built and signed by the site deploy, once a signing key
exists. One-time setup:
```sh
gpg --quick-gen-key "FRC 190 training apt repo" ed25519 sign never   # empty passphrase
gpg --armor --export-secret-keys "FRC 190 training apt repo"          # paste into the secret below
```
Save the output as the repository secret `APT_SIGNING_KEY` (Settings → Secrets → Actions), and
keep a backup: a new key means every server has to download the new public key.

**From a repo checkout instead** (development, or a machine without the package): `touch .env`
(optional overrides, see `.env.example`), run `./advantagescope-lite/build.sh`, then
`docker compose up -d --build` and open `http://localhost:8787/setup?code=$(cat state/setup-code)`.
This builds the server from your checkout; the setup is saved in `platform/state/`.

## Windows (the pit computer)

The same stack runs on Windows inside WSL2. **Install it with `frc190-training-setup.exe`** (the
`frc190-training-setup` artifact of a "Training platform" workflow run, kept 30 days). That one file
turns on Windows' Virtual Machine Platform feature, installs WSL (Microsoft's own package, pinned in
`windows/wsl.json`; skipped if the same or newer is there), then installs the server's `.msi`. The
`.msi` on its own (`frc190-training-msi`) is for machines that already have WSL.

What CI tests: the launcher's unit tests; the WSL distro, booted on Linux the way WSL runs it (start,
`/healthz`, AdvantageScope, the sandbox network, stop); and the real `.msi` on a Windows runner
(install, account, startup task, permissions, the off switch, upgrading from an older version,
uninstall). Hosted runners can't run WSL2, so the one thing only a real machine tests is WSL itself
starting the distro (`platform/windows/installer/test-installer.ps1` runs on any spare Windows PC).

Needs Windows 10 2004+ or 11 (x64), virtualization turned on in the BIOS, and about 20 GB free.
Uninstalling leaves WSL installed (other programs may use it).

1. Run `frc190-training-setup.exe` (it asks for admin). If it says Windows must restart (it just
   turned on Virtual Machine Platform), restart: the server then starts by itself.
2. Otherwise click **Launch** at the end to open the setup page (Start menu → FRC 190 Training
   Server → **Set up training server** opens it any time). The first start imports the WSL distro
   and pulls the images, so the page can take several minutes to appear.
3. On the setup page, **Import setup** with the file exported from the Linux server (and its
   passphrase), or do the two steps there (GitHub App, tunnel token) if this is the only server.
   Only run one server at a time: they share the same tunnel and address.

**How it runs.** WSL can't run as a Windows service account, so the installer creates a hidden,
non-admin local account, `frc190svc`, and a Scheduled Task ("FRC190 Training Server") that runs
`frc190-training.exe run` as that account at boot, whether or not anyone is signed in. That starts
the `FRC190Training` WSL2 distro, which runs Docker and the same compose stack as Linux, so the
student sandbox is unchanged. Only admins and `frc190svc` can read the config folder (its `state\`
holds what the setup page saved: the GitHub App key and the tunnel token). The setup page reaches
the server through WSL's localhost port forwarding (`http://localhost:8787`).

**Off switch (events).** Start menu → FRC 190 Training Server:

| Shortcut | Does |
| --- | --- |
| Set up training server | Opens the setup page (admin). |
| Stop training server | Stops it now. Anyone can do this. |
| Don't start at boot (events) | Stops it and keeps it off after restarts. |
| Start training server / Start at boot | Undo the above (admin). |
| Training server status, Logs | What it's doing; `logs\server.log` has the stack's output. |

The same commands work from a terminal: `"C:\Program Files\FRC190Training\frc190-training.exe" stop`.
`WSL_MEMORY` and `WSL_PROCESSORS` in `.env` cap the whole VM (default 8 GB, 4 cores); lower them if
the computer is busy with other work.

**Updating.** Install a newer `.msi` over the old one. It stops the server, replaces the WSL
distro (the server re-clones student repos from GitHub; nothing is lost), and starts it again. New
server and runner images are pulled every time the server starts.

**Uninstalling** removes the task, the account and the distro, but leaves the setup and `.env` in
`C:\ProgramData\FRC190Training`; delete that folder by hand to remove everything.

Building the installer files yourself: `platform/windows/build.sh` (Linux, needs Docker and Go)
writes `platform/windows/out/`; the `.msi` is then built on Windows with WiX v5 (see
`platform/windows/installer/Package.wxs`).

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

Then on the server: `docker pull ghcr.io/team-190/frc190-training-runner:latest`.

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
| **PathPlanner in the browser.** No official web build. Plan: try `flutter build web` on a fork with file I/O redirected to the workspace API; otherwise stream the desktop app over noVNC; otherwise a read-only path viewer. | 1-week spike, not started |
| **Toolchain-update PRs to existing student repos** after a WPILib bump (the GitHub App opens a PR that touches only `build.gradle`, `vendordeps/`, and the wrapper). | Not started; new repos are always current |
| **Robot tracks** (one per robot: Horse, Turnover, DoomSpiral, StackUp, Redundancy, Poot), on current GompeiLib (`toolchain.json` `gompeilib`). **Done: Horse** (53 lessons), **Turnover** (97), **DoomSpiral** (79), **StackUp** (42), **Redundancy** (55) and **Poot** (59), all in the student-block format below. Turnover and DoomSpiral are 2k26-Robot-Code ported to 2027 by `tools/port-2k26-robot.sh <track> <robot>` (`tools/port_2k26.py` + `<track>/port-fixes.patch`, reproducible). The 2025 tracks are 2k25-Robot-Code rebuilt on GompeiLib by `tools/port-2k25-robot.sh <track>` (`tools/port_2k25.py` + `<track>/port-fixes.patch`; refresh a patch with `tools/regen-patch.sh <track>`). The old single-mechanism practice courses are in `training/archive/`. | Done |
| **Load test on the server.** Have about 6 students build and simulate at once and tune `MAX_CONCURRENT_BUILDS`. | Needs the hardware |

Roadmap and order of work: [PLAN.md](./PLAN.md#not-started--in-progress). Done since the first draft: AdvantageScope Lite live data (via `advantagescope-lite/nt-url-override.patch`
and the IDE's 📈 button), a websocket Origin check, and a headless-Chrome pass over the IDE.
