# FRC 190 Training Platform

Backend for the in-browser IDE at [frc190code.com/ide](https://frc190code.com/ide). It runs on the
team's dedicated x86-64 server and does four things:

1. **GitHub login.** Only members of the Team-190 org get in; members of the `mentors` team get the
   mentor view.
2. **Per-student repos.** It creates a private `Team-190/<course-prefix><login>` from the course's
   template repo, keeps a working copy on the server, autosaves, commits as the student, and pushes.
   Only that student (and mentors and owners) can see it: see [Student privacy](#student-privacy).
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
| `advantagescope-lite/build.sh` | Builds AdvantageScope Lite at the tag in `training/toolchain.json`, with two patches: `nt-url-override.patch` (the IDE's NT4 proxy) and `ide-layout.patch` (the IDE sets each lesson's layout). |
| `pathplanner-web/build.sh` | Builds PathPlanner for the browser at the commit in `training/toolchain.json` (plus `web-workspace.patch`); CI copies it to `static/pathplanner/`, where the IDE's PathPlanner pane loads it. See [PATHPLANNER_SPIKE.md](./PATHPLANNER_SPIKE.md). |
| `elastic-web/build.sh` | Puts the official web build of Elastic (pinned by checksum in `training/toolchain.json`) and our `bridge.js` together. CI copies it to `static/elastic/`, where the IDE's Elastic tab loads it. |
| `java-playground/build.sh` | Builds the Java compiler that runs in the browser (javac + TeaVM, pinned in `training/toolchain.json`) and the practice kit (real WPILib classes plus small stand-ins in `kit/`). CI copies it to `static/playground/`. `--kit` rebuilds only the kit. |
| `docker-compose.yml` | Server + AdvantageScope Lite + Cloudflare Tunnel. |
| `desktop/` | **The FRC 190 Training Server app** (Flutter, Windows + Linux): start/stop, start at boot, setup, settings and logs. The only thing people open; the installers put it in the Start menu / applications menu and nothing on PATH. |
| `linux/` | The Linux package (`.deb`): systemd service, the app's helper (`frc190-training-ctl`, run through pkexec), the apt repo scripts. |
| `stack/` | `start.sh` / `stop.sh`: bring the compose stack up and down. Shared by the Linux package and the Windows WSL distro. |
| `branding/` | The server logo and the icons made from it (`make-icons.sh`): the `.exe`, `.msi`, and `.deb` all use them. |
| `windows/` | The Windows installer: `frc190-training.exe` (launcher, Go: the startup task and the app's helper), the WSL2 distro (`rootfs/`), and the `.msi` (`installer/`). |
| `../training/templates/` | **Submodule: `Team-190/training-templates`** (private). Every course's robot code (`courses/<course>`), shared season lesson text (`seasons/`), build files (`shared/`), GompeiLib (`lib/`), the WPILib/vendordep manifest (`toolchain.json`), and the snapshot/publish tool (`scripts/training.mjs`). The submodule pointer is the pin: the site builds and publishes exactly that commit. |
| `../training/toolchain.json` | Versions of the IDE's own tools (code-server, AdvantageScope, PathPlanner, Elastic, the playground). |

## First-time setup on the server

Use a dedicated x86-64 machine with Ubuntu 24.04 on an **SSD**: Gradle is I/O heavy. RAM is the main
limit: each active student's sandbox runs their VS Code (code-server, with the Java language server
at up to `LSP_MEMORY`, 700 MB), a Gradle daemon and the sim, so plan on roughly 2–2.5 GB per student
with the IDE open (16 GB for about 6, 32 GB for about 12; `RUNNER_MEMORY` caps each sandbox), and set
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
   or download the `.deb` from the newest release on this repo's Releases page (each main build
   publishes one release with both the Windows setup and the Linux `.deb`) and `sudo apt install ./frc190-training_*.deb`. A `.deb` built on main adds the apt repo
   itself. The server starts right away (on at boot from now on).
3. **Open the FRC 190 Training Server app** (applications menu) and go to **Setup** → **Unlock
   setup** (asks for an admin's password once; it's remembered for a few minutes). Then:
   - **Connect GitHub.** Opens your browser at GitHub with the App filled in (permissions, webhook,
     login callback); confirm, then install it on Team-190. You need to be an org owner. The App
     also signs students in, so there's no separate OAuth App.
   - **Paste the Cloudflare Tunnel token** into the app. The tunnel (`frc190-training`, under
     Networking → Tunnels in the Cloudflare dashboard) already exists with its two routes:
     `api.frc190code.com` → `http://server:8787` and `ascope.frc190code.com` → `http://ascope:5808`.
     Copy the **Tunnel token** from its page.

   Each step turns green; it's done when it says "All set up".

That's it. Settings live in `/var/lib/frc190-training` (only root and the server can read it); nothing
goes in a file by hand. Optional overrides (`/etc/frc190-training/.env`) are on the app's
**Settings** page.

**A second machine** (the pit computer, or a replacement server): in the first one's app, Setup →
**Export…** with a passphrase; on the new one, install, then Setup → **Import…**. It reuses the same
GitHub App and tunnel, so run only one at a time.

**One-time, team-wide** (already done unless noted): the template and solutions repos exist in
Team-190 (one per `templateRepo` / `solutionsRepo` in `training/*/course.json`; CI fills them, or
`npm run training -- publish <course>`), and the `frc190-training-server` and
`frc190-training-runner` packages must be **public** (GitHub → Team-190 → Packages → Package
settings) so servers can pull them.

**The app** (FRC 190 Training Server, in the applications menu or the Windows Start menu) is how
you run the server day to day:

| Page | Does |
| --- | --- |
| Server | Running? Start / Stop / Restart (a stop also removes every student sandbox); **Start at boot** on or off (turn it off at events); the addresses it answers on. |
| Setup | GitHub App, tunnel token, export/import of the setup. |
| Settings | The optional overrides (`.env`) as a form; offers to restart to apply. |
| People | Who is using the IDE right now (active or idle, which projects, since when), with **Sign out** to kick someone: their work is committed and pushed, their sandboxes stop, and their login stops working until they sign in again with GitHub. **Student logs**: each person's own log (**Log**, also for people who aren't on now): sign-ins, projects opened, saves, builds with their errors, lesson checks, simulations (and the exception when one crashes), and their sandbox starting and stopping. Kept on the server in `WORKSPACES_DIR/.logs/students/<login>.log` (no sandbox can see it), up to about 2 MB each. Needs the same unlock as Setup. |
| Logs | Everything the server does, live, from one log file: every container's output, plus a `session:` line for each sign-in, sign-out, kick, and person coming online or going idle. Linux: `/var/log/frc190-training/server.log` (group `adm`; also in the journal). Windows: `C:\ProgramData\FRC190Training\logs\server.log` (the launcher's own lines too, marked `launcher:`). |

Actions that change something ask for an admin's password (Linux: polkit, remembered for a few
minutes) or UAC (Windows). Nothing is added to PATH. **A server with no screen** (over SSH): the
app's helper does the same from a terminal, by its full path:
`sudo /usr/lib/frc190-training/frc190-training-ctl help` (status, start, stop, restart, enable,
disable, setup, logs, config).

**Updating:** `sudo apt upgrade` (or install a newer `.deb`). It stops the service, replaces the
files (the app too), and starts it again; turning off start at boot is kept. New server and runner images are pulled every time
it starts. **Removing:** `sudo apt remove frc190-training` keeps `/etc/frc190-training`;
`sudo apt purge frc190-training` also deletes the setup (`/var/lib/frc190-training`) and the
workspaces (student work is on GitHub; the GitHub App stays on GitHub too).

CI tests the package on every push and pull request: it installs it on the runner and checks the
app's files and menu entry (and that nothing lands on PATH), the helper the app uses (JSON status,
settings), the service, the stack coming up (`/healthz`, AdvantageScope, the sandbox network), the
off switch, restart after a crash, upgrading from an older version, remove and purge
(`platform/linux/test-deb.sh`). The app itself: `flutter analyze` and `flutter test` in
`platform/desktop` (CI job "Desktop app").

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

The same stack runs on Windows inside WSL2. **Install it with `frc190-training-setup.exe`**, from
the newest release on this repo's Releases page (tagged `windows-v…`, which the Windows app's
updater looks for; the same release also holds the Linux `.deb`). That one file
turns on Windows' Virtual Machine Platform feature, installs WSL (Microsoft's own package, pinned in
`windows/wsl.json`; skipped if the same or newer is there), then installs the server's `.msi`. Always
use the setup, also for updates: the bare `.msi` (CI artifact `frc190-training-msi`, for testing)
registers as a separate entry in Installed apps.

What CI tests: the launcher's unit tests; the WSL distro, booted on Linux the way WSL runs it (start,
`/healthz`, AdvantageScope, the sandbox network, stop); and the real `.msi` on a Windows runner
(install, account, startup task, permissions, the off switch, upgrading from an older version,
uninstall). Hosted runners can't run WSL2, so the one thing only a real machine tests is WSL itself
starting the distro (`platform/windows/installer/test-installer.ps1` runs on any spare Windows PC).

Needs Windows 10 2004+ or 11 (x64), virtualization turned on in the BIOS, and about 20 GB free.
Uninstalling leaves WSL installed (other programs may use it).

1. Run `frc190-training-setup.exe` (it asks for admin). If it says Windows must restart (it just
   turned on Virtual Machine Platform), restart: the server then starts by itself.
2. Otherwise click **Launch** at the end: it opens the **FRC 190 Training Server** app (Start menu)
   on its Setup page. **Unlock setup** (UAC) waits for the server: the first start imports the WSL
   distro and pulls the images, so it can take several minutes.
3. **Import…** the file exported from the Linux server (and its passphrase), or do the two steps
   (GitHub App, tunnel token) if this is the only server. Only run one server at a time: they share
   the same tunnel and address.

**How it runs.** WSL can't run as a Windows service account, so the installer creates a hidden
local account, `frc190svc`, and a Scheduled Task ("FRC190 Training Server") that runs
`frc190-training.exe run` as that account at boot, whether or not anyone is signed in. That starts
the `FRC190Training` WSL2 distro, which runs Docker and the same compose stack as Linux, so the
student sandbox is unchanged. Only admins and `frc190svc` can read the config folder (its `state\`
holds what the setup page saved: the GitHub App key and the tunnel token). The app reaches the
server through WSL's localhost port forwarding (`http://localhost:8787`). `frc190svc` is an
administrator and the task runs with its full rights, so the server can install its own updates
with nobody at the computer (see Automatic updates).

**Off switch (events).** In the app's Server page: **Stop** (anyone can), and turn off **Start at
boot** (UAC) so it stays off after restarts. The app runs `frc190-training.exe app <op>` for these
(JSON answers, UAC when needed); the launcher isn't on PATH or in the Start menu, but still works
from a terminal: `"C:\Program Files\FRC190Training\frc190-training.exe" status`. The Settings page has
**Memory limit** and **Processor limit** (`WSL_MEMORY`, `WSL_PROCESSORS`), which cap the whole VM
(default 8 GB, 4 cores); lower them if the computer is busy with other work.

**Automatic updates (Linux and Windows).** The process that runs the server checks every 2 minutes
and installs what's new by itself; there is no separate updater:
- **Server images** (`start.sh` on both systems, via `check-images.sh`): it pulls the server,
  AdvantageScope and cloudflared images, and the student sandbox (runner) image. If a running
  server image changed, it warns everyone in the IDE, waits 15 s, stops the stack and exits 75;
  systemd / the Windows launcher start it again on the new images.
- **Student sandboxes** (the server, `Runner.maintain()` in `server/src/runner.ts`, every minute):
  once a newer runner image is pulled, a sandbox nobody is connected to is removed (the next open
  starts one on the new image; opening the IDE also replaces a stale one nobody is on). A sandbox
  in use gets a 15 s warning in the IDE (VS Code saves open files), waits for running builds, and
  is replaced; the IDE then reloads VS Code. Files are on the host, so nothing is lost; a running
  sim stops. The runner image usually lands about half an hour after the server image (it warms
  the Gradle caches), so this is what moves everyone to the new VS Code extension. Sandboxes with
  nothing connected (the IDE page's console, VS Code, the Driver Station) are also removed after
  `SIM_IDLE_MINUTES`.
- **The app and installer:** on Windows, `frc190-training.exe run` checks this repo's GitHub
  Releases (with an ETag, so it stays well under GitHub's rate limit), downloads the setup .exe,
  warns the IDE, waits 15 s, and installs it silently (the app closes; reopen it from the Start
  menu). On Linux, `start.sh` checks the frc190code.com apt source and installs a newer
  `frc190-training` through `systemd-run`; the app restarts itself on the new version.
- **The warning:** the server's `/api/local/restart-notice` (only from this computer, with the
  token it writes to `state/local-token`) tells every open IDE, which counts down 15 s, saves, and
  sends students back to the knowledge base. On shutdown the server also commits and pushes every
  open workspace. The IDE's status bar shows what's running (`GET /api/version`).

**Updating by hand.** In the app: Server page → **Updates** → **Update to …** (UAC). It downloads the
newest `frc190-training-setup.exe` from this repo's GitHub Releases (CI publishes every main build
as `windows-v1.0.<run>`, job `windows-release`), checks it against the SHA-256 GitHub lists for it,
closes the app, updates WSL itself (`wsl --update`; nothing else does), installs it with a progress
bar, then reopens the app (log: `logs\update.log`). It stops the server, replaces the app, the launcher
and the WSL distro (the server re-clones student repos from GitHub; nothing is lost), and starts it
again. Running a newer setup `.exe` by hand does the same. Don't install a bare `.msi` over a
setup install: it upgrades the files but adds a second "FRC 190 Training Server" to Installed apps.
New server and runner images are also pulled every time the server starts, so server-only changes
need just a restart. New computers: the release's `frc190-training-setup.exe`.
CI also rebuilds everything from scratch every Monday (and on demand: Actions → Training platform →
Run workflow), so Ubuntu, Docker, Node and Java fixes arrive even when nothing in the repo changed.

On other pushes CI builds only what changed (the `changes` job in `training.yml`): lessons and
template publishing on `training/**`; server tests and the server image on `platform/server/**`; the
desktop app, installers and GitHub Release on `platform/{desktop,windows,linux,stack,branding,advantagescope-lite}`.
The runner image holds only dependencies, so it rebuilds only when their hash changes (runner-image
files, `toolchain.json`, `team-repos.json`, the Gradle init scripts, the courses' build files and
vendordeps); otherwise `latest` is pointed at the existing `deps-<hash>` image in seconds.

**Uninstalling** removes the task, the account and the distro, but leaves the setup and `.env` in
`C:\ProgramData\FRC190Training`; delete that folder by hand to remove everything.

Building the installer files yourself: `platform/windows/build.sh` (Linux, needs Docker and Go)
writes `platform/windows/out/`; the app is built on Windows (`flutter build windows` in
`platform/desktop`, plus the MSVC runtime DLLs next to it), and the `.msi` with WiX v5 (see
`platform/windows/installer/Package.wxs` and the windows-installer job in
`.github/workflows/training.yml`).

## Courses, templates and student repos

The robots and lessons live in **`Team-190/training-templates`**, checked out here as the
`training/templates` submodule. It holds every course and one pinned GompeiLib (`lib/`, pulled with
its **Pull GompeiLib** workflow like any robot repo) and one pinned WPILib (`toolchain.json`). Each
course has its own CI job there (it runs only when that course, or something every course uses,
changes: check, lesson tests, a headless sim run). On `main`, its CI opens a PR here bumping the
submodule (`training-templates` branch; needs the `SITE_PR_TOKEN` secret there). Merging that PR is
how a change reaches students: the site's CI then

1. builds the site from that commit's lesson text,
2. rebuilds the runner image when its dependencies changed (students build offline),
3. publishes (`publish-templates` job, `npm run training -- publish`) to
   - **`Team-190/training-student`**: the one template. `main` has a folder per course at its first
     lesson; `snapshots/<course>/<lesson>-start` branches hold each lesson's starting point (reset a
     file, jump to a lesson). Publishing is deterministic, so an unchanged lesson keeps its commit.
   - **`Team-190/training-solutions`** (mentors only): every course finished.

Each student has **one repo, `Team-190/student-<login>`**, made from the template. Each course is a
standalone Gradle project in its own folder, which the IDE opens on its own (a sparse checkout of that
folder). `<course>/.frc190/source.json` records the training-templates commit and lesson the folder
came from; `<course>/.frc190/progress.json` the lessons passed.

### Update PRs

When a new commit is published, **each student repo gets one PR** (branch `update/<commit>`, title
**Update your training courses**) bringing every course folder up to it (`server/src/updates.ts`).
For each folder, the server works out the folder's lesson snapshot at its old commit (what the
student started from) and at the new one, then per file:

- the student never changed it: it takes the new version (or is deleted, if the lessons dropped it);
- both changed it: a line-by-line three-way merge. Where a change overlaps the student's own lines,
  **their lines are kept** and the PR shows what changed there (in the lesson, and in the finished
  code) for them to do by hand with a mentor;
- only the student changed it: it stays as it is.

This one PR covers build files, WPILib, GompeiLib, lesson stubs and lesson tests alike. It replaces
the older toolchain-update and lesson-update PRs (the server closes any still open). Students see a
notification in the IDE with **Apply** (the server saves their work, works the PR out again so edits
made since are kept, merges it and pulls it); mentors can merge it on GitHub. The server keeps a
mirror of training-templates in `<STATE_DIR>/training-templates` to compute old snapshots, and only
uses commits on its `main` (a student could edit `source.json`).

**The update check** runs in the server 30 s after start and every `UPDATE_CHECK_MINUTES` (10): it pulls
any student repo that moved on GitHub into its open workspaces (a laptop push, a merged PR) and opens
update PRs on repos behind the template. Webhooks do the same at once; the check catches what they
miss. Mentors can run or preview it (signed in to the site, from the browser console):

```js
await fetch('https://api.frc190code.com/api/mentor/updates?dryRun=1', { method: 'POST', credentials: 'include' }).then((r) => r.json())
// drop dryRun=1 to open the PRs; add &repo=student-alice for one repo; GET shows the last run
```

This needs the App's **Pull requests: read and write** permission. An App created before it was added
lacks it: the setup page says so and links to where to add and accept it.

### After a server update

When the server starts as a new version (a new server build or runner image), **every student
environment starts over from GitHub** (`server/src/environments.ts`): unsaved work in each working
copy is pushed to a `rescue/<time>` branch of its repo first, then the working copies, the VS Code
data and the sandboxes are removed and every project is cloned again in the background, four at a
time. A working copy whose rescue push fails (offline) is **kept** as it is, logged, and listed at
`GET /api/mentor/environment-reset`. Logs and activity are kept.

### One student's recorded data

On the mentors' page, a student's **Recorded data** section downloads everything recorded about them
as JSON, or deletes it for good (type their login). Their code and lesson progress stay in their repo.

### Updating WPILib or GompeiLib

In training-templates: `toolchain.json` has the WPILib and vendordep versions; `lib/` is GompeiLib
(its Pull GompeiLib workflow updates it). Change them in a PR there, fix what the course jobs report
in `courses/<course>/`, merge, then merge the submodule-bump PR here. The update PRs carry the change
to existing student repos.

## Load test (sizing the server)

Before a training session, find out how many students the server handles at once. Run it when **no
students are on**: it refuses to start while students' sandboxes are up.

- **Any server (Linux or the Windows pit computer):** in the app, open the **Setup** tab, click **Unlock setup**
  (an admin prompt), then **Open the load test**. It opens the browser setup page at its **Load test** section.
  You can also click **Open the setup page in a browser** and scroll down. Pick the number of students, minutes per round and the build limits to try, then
  **Start load test**. The output streams into the page; **Stop** cleans up.
- **Linux over SSH:** `sudo /usr/lib/frc190-training/frc190-training-ctl load-test --students 6 --builds 2,4,6`
  (`--help` lists the options: `--course`, `--lesson`, `--minutes`, `--no-lsp`, …).

Each simulated student gets a real sandbox (same memory/CPU limits and build queue as a student) with
a language server. Each one clones the course's starter code, builds, starts the sim, drives it from a
Driver Station connection, reads AdvantageScope data over NT4, and edits and rebuilds every minute or
so while the sim runs. It runs one round per build limit and reports, for each round:

- build, queue-wait, sim-start and first-data times (p50 / p95 / max);
- the robot's 20 ms loop overruns per minute (how smooth the sims are);
- sandbox and host memory, and CPU.

It then recommends a `MAX_CONCURRENT_BUILDS`: the highest one that kept host RAM above 10% free, sims
under ~5 overruns/min and warm builds under 30 s. It also says if `RUNNER_MEMORY` is too tight. Set the
values in the app's **Settings** (`.env`: `MAX_CONCURRENT_BUILDS`, `RUNNER_MEMORY`, `RUNNER_CPUS`; on
Windows the VM's own caps are **Memory limit** / **Processor limit**) and restart. The full numbers are
saved as JSON under `<workspaces>/.loadtest/`.

If memory is the only thing that ran short, it says so. On the Windows pit computer that usually means
WSL's default cap, which is half the machine's RAM. Raise **Settings → Memory limit** and run it again. As
measured on 2026-12-09 with Horse and language servers, each student needs about 1.1 GiB on average and
up to 1.7 GiB, so 6 students fill a 7.76 GiB VM.

## Local development (no GitHub, no Docker)

```bash
npm run training -- build                     # generate lesson snapshots (fake GitHub seeds from these)
cd platform/server && npm ci && npm run dev:local
# in another terminal, from the repo root:
TRAINING_API_URL=http://localhost:8787 npm start
```

For the editor in local dev, unpack the code-server release pinned in `training/toolchain.json` →
`vscode`, install the extensions into a folder of your choice
(`<cs>/bin/code-server --extensions-dir <ext> --install-extension <vsix>` for the redhat.java
linux-x64 VSIX, vscode-java-debug, and `platform/vscode-extension/frc190-training.vsix` from
`npm ci && npm run package` there), and start the server with
`LOCAL_CODE_SERVER=<cs>/bin/code-server LOCAL_CODE_SERVER_EXTENSIONS=<ext>`. Without them, `/ide`
says there's no VS Code (builds and sims still work through the API). For team repos on WPILib
2025/2026 also set `LOCAL_JDK17_HOME=<a JDK 17>`. Team repos are cloned from GitHub once into the
fake GitHub.

Open http://localhost:3000/ide and click **Sign in**: dev mode logs you in as `student`, or use
`http://localhost:8787/auth/dev-login?login=<name>` (names starting with `mentor` are mentors).
`RUNNER_MODE=local` runs Gradle directly on your machine **without a sandbox**. It refuses to start
with an `https` API_ORIGIN.

### The student journey test

`platform/e2e` runs one student's whole journey in headless Chrome against the real server and the
built site: sign in, open Horse's first lesson, fail its check, write the code in VS Code, pass,
simulate, then a mentor sees it, downloads it and deletes it. It uses dev mode (no GitHub, no Docker),
on ports 18787 and 13000. About a minute, once the setup is done:

```bash
(cd platform/server && npm ci) && cd platform/e2e && npm ci
./setup.sh        # VS Code, lesson snapshots, the site; after a change, only its part: ./setup.sh site
npm test          # CHROME_PATH=... if google-chrome isn't on PATH; logs and screenshots: .cache/logs
```

CI runs it on PRs and main (job "Student journey"). The server image isn't published unless it passes.

## How student work is kept safe

- VS Code saves files after 1 s of no typing (`files.autoSave`, a default the student can change).
  The server looks for changed files every 5 s and commits after 60 s without changes, before every
  Build/Simulate, and on **WPILib: Save Checkpoint**, with the student as author
  (`<id>+<login>@users.noreply.github.com`). Commits the student makes in VS Code's Source Control
  are pushed with the next sync.
- GitHub tokens never touch the working copy: the server passes them to each git command as a
  header, and `.git/config` holds only the plain URL. Students have a terminal in their sandbox,
  so anything in the workspace is theirs to read.
- Students also push from WPILib VS Code to run on a real XRP. The push webhook makes the server
  `pull --rebase`. If browser edits conflict, they're pushed to a `web-autosave/<timestamp>` branch,
  the working copy is reset to `main`, and the IDE shows a banner. `main` is never force-pushed.
- Students can only change their work under `src/`: everything else in a course is read-only in VS
  Code (`files.readonlyInclude`), and only `src/` is ever committed, so the toolchain stays under the
  manifest's control even if someone edits `build.gradle` from the terminal.
- **Team robot code** (`training/team-repos.json`): students can also open the team's real robot
  repos (File → Open Recent, or the Welcome page at `/ide`). Each student works on their own branch
  `students/<login>` of the real repo, made from its default branch the first time; the server only
  ever pushes that branch (conflicts go to `web-autosave/<login>/<timestamp>`), never `main`.
  Everything is editable except the build (`build.gradle`, `settings.gradle`, wrapper, `vendordeps/`,
  `.wpilib/`) and `.github/`. Those repos are public, so students' branches (and their names on the
  commits) are too. The sandbox has no internet, so the runner image warms each repo's dependencies
  when it's built (weekly in CI): a branch that adds a new dependency won't build until the next
  image. To simulate, set the robot type to a sim one in the code (e.g. `RobotConfig.ROBOT`), as in
  WPILib VS Code; the server makes the sim headless with halsim_ws
  (`platform/runner-image/gradle/platform-sim.init.gradle`). Adding a repo: add it to
  `team-repos.json` (with its JDK: 17 for WPILib 2025/2026, 25 for 2027, and simulate task) and
  rebuild the runner image. The setup page warns if the App can't see a listed repo.

## The editor: VS Code in the browser

`/ide` shows each student real VS Code: **code-server** running in their own sandbox (the runner
container's main process), with the **Red Hat Java** extension (Eclipse JDT LS: completion,
errors, go to definition, refactoring), **Debugger for Java**, and the IDE's own extension
(`platform/vscode-extension`). All three are installed in the runner image, pinned with
checksums in `training/toolchain.json` → `vscode`. It works the way CodeRunner does
(chiefdelphi.com/t/523592).

- **How the browser reaches it.** code-server listens on a unix socket in
  `<WORKSPACES_DIR>/.run/<id>/`, which is mounted into that sandbox only. The server proxies
  `/vscode/<project>/` (HTTP and websockets) to the signed-in student's own socket
  (`server/src/codeserver.ts`). Only the site may frame it (`frame-ancestors`). code-server has no
  password: no other sandbox can reach the socket, and the sandboxes have no other way in.
- **What the student's VS Code knows about the server.** The extension talks to the server over a
  second socket in the same folder (`server/src/control.ts`, one JSON message per line). Through it
  come **WPILib: Simulate Robot Code** (F5), **Debug Robot Code**, **Build Robot Code**, **Stop
  Simulation** (Shift+F5), **Open Driver Station / AdvantageScope / Elastic / PathPlanner / API
  Docs** (Ctrl+Alt+Shift+D/A/E/P/H; H looks up the word under the cursor in a Java editor),
  **Keyboard Shortcuts** (Ctrl+Alt+Shift+K), **Save Checkpoint**, **Reset File to the Start of a
  Lesson**, **Apply Project Update**, and **Open Another Project…** (Ctrl+R). The editor-title W
  button lists them, and status bar items show the sim and open the tools. Builds go through the
  server's queue (`MAX_CONCURRENT_BUILDS`). The real `vscode-wpilib` extension isn't installed:
  its Simulate, Deploy and tool commands expect a desktop WPILib install.
- **The tools** (Driver Station, AdvantageScope Lite, PathPlanner, API docs) are split panes on the
  `/ide` page beside VS Code. The page opens them when the extension asks (a status bar button, a
  command), by itself when the sim starts or a `.path`/`.auto` file is opened, unless the student
  closed that tool before.
- **Settings.** The server writes `Machine/settings.json` in the project's VS Code data every time
  the sandbox starts (`server/src/vscode-settings.ts`): the offline Gradle import, the JDKs, the
  language server's heap (`LSP_MEMORY`) and fast-warm-up JIT flags, Lombok, read-only rules, no
  telemetry, no AI features, no port forwarding. Machine settings beat the student's. First-run
  defaults (theme, autosave) go in `User/settings.json`, which the student may change.
- **Per student and project**, `<WORKSPACES_DIR>/<login>/.vscode-data/<project>/` keeps VS Code's
  state and the Java extension's caches, so the second open skips the Gradle import (about 30–60 s
  the first time: "Java: Importing…" in the status bar).
- **Debug Robot Code** starts the sim with `FRC190_DEBUG=1`: `platform-sim.init.gradle` adds a JDWP
  agent on `127.0.0.1:5005` (inside that sandbox only) to GradleRIO 2027's `run` task, and the
  extension attaches the Java debugger. Team repos on WPILib 2025/2026 (`simulateJava`) can't be
  debugged; the extension says so.
- **The terminal** works and is offline: `offline.init.gradle` makes `./gradlew` offline too, and
  `skip-deploy-deps.init.gradle` skips GradleRIO's `downloadDepsPreemptively` (the robot-side
  libraries for a deploy, which the image doesn't cache), so `./gradlew build` works.
- **Memory.** On 2026-12-13 one sandbox with VS Code, the Java language server (after the import),
  Gradle and the Horse sim used 1.7 GiB of its 2.5 GiB (`RUNNER_MEMORY`), about 0.4 GiB more than
  the old custom editor. Re-run the load test before planning a big session.

## Student privacy

Each student sees only their own training repos. Templates and solutions are mentors-only:

| Repo | Who can read it |
|---|---|
| `*-training-template`, `frc-foundations-template`, `*-training-solutions` | Owners, `mentors` team |
| `xrp-<login>` (any course) | That student (direct collaborator, write), `mentors` team (maintain), owners |
| The team's other repos | Whichever teams you give them to |

Students sign in as Team-190 members, so this depends on the org's settings. The setup page
warns while they're wrong. In **Organization settings → Member privileges**:

1. **Base permissions: No permission.** With the default (Read), every member, students included,
   reads every private repo, including other students' work and the solutions.
   ⚠️ This applies to the whole org. **Before switching**, give a team with every member (e.g.
   `everyone`) Read or Write on the repos members should still see (robot code and so on), and
   not on the training repos.
2. **Repository forking:** turn off forking of private repositories (a fork escapes the repo's
   access).
3. Give the **`mentors`** team Read on the template and solutions repos. The server already gives
   it maintain on each student repo. Make sure no team with students on it has access to the
   templates or solutions.

The server also enforces this on every open: each student repo records its student's GitHub user
id in its description (a login can be renamed and reused, and the new owner of a login doesn't get
the old one's repo: the IDE refuses with "belongs to a different GitHub account"). Anyone else
added to a student repo directly, or invited, is removed.

### Finding training repos

GitHub has no folders for repos, so training repos are grouped by topic. Filter the org's repo
list with these:

- [`topic:training-student`](https://github.com/orgs/Team-190/repositories?q=topic%3Atraining-student):
  students' repos. The server tags these itself.
- [`topic:training-template`](https://github.com/orgs/Team-190/repositories?q=topic%3Atraining-template):
  lesson templates.
- [`topic:training-solution`](https://github.com/orgs/Team-190/repositories?q=topic%3Atraining-solution):
  finished solutions.
- [`topic:training`](https://github.com/orgs/Team-190/repositories?q=topic%3Atraining): all of
  the above.

Tag the template and solutions repos once, and again for a new course's repos:

```bash
for r in $(gh repo list Team-190 --limit 500 --json name -q '.[].name | select(endswith("-template"))'); do
  gh repo edit "Team-190/$r" --add-topic training --add-topic training-template
done
for r in $(gh repo list Team-190 --limit 500 --json name -q '.[].name | select(endswith("-training-solutions"))'); do
  gh repo edit "Team-190/$r" --add-topic training --add-topic training-solution
done
```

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
- Page text lives in `courses/<course>/lessons.yml` in training-templates (idea, steps, escalating hints, check, quiz).
  `npm run training -- pages <course>` writes the MDX pages and the overview's lesson table. Pages
  show only the starter view of the code (`<Todo>`), never the solution.
- **One format, fading guidance.** Every lesson page has the same layout: the idea, the task as
  numbered `steps`, hints, and how to check.
  - `steps:` is a list of `{title?, do, why?, look?, checkpoint?}` (a plain string is shorthand for
    `{do}`). Phrase steps as *find / decide / write*, never the answer line. `look` is an API
    reference shown as a 📖 link. A lesson can also have its own `look:` list: those show only in the
    IDE's Docs tab.
  - **Write less as the track goes on.** Early lessons: 4–6 small steps, with `why` and 📖 links.
    Middle: 2–4 steps; `why` and links only for what's new. Late: 1–3 goal-level steps ("wire it the
    way you wired the roller floor").
  - In any text, `<Api name="TalonFX#setControl" />` links into the docs. References are `Class`,
    `Class#member`, `Class.member`, `Outer.Inner`, a fully qualified name, or `lib:Class`; a bare
    member name picks the most general overload, and inherited members resolve. Point hints at the
    docs instead of naming the method outright, except in the last hint.
- **A visual of its own in every lesson** (a track with `visuals: true` in its lessons.yml, or a list of
  the units that are done; every unit of every robot has one now).
  Each one is made for that lesson. Don't build a kit and fit lessons into it: we tried that twice, and
  students couldn't follow it.
  - Start from what a student will get wrong, then pick the form that shows it: a drawing, an
    animation, a map, a labeled controller, a simulator. If a drawing is enough, it's a drawing. With
    the text covered, it should still make the point.
  - It lives in `src/components/training/lessons/<course>/<lesson id>.tsx`. The text places it where it
    belongs (`<Gearbox />` in the idea or a step) and `pages` adds the import. Foundations' are in
    `lessons/foundations/`, imported by hand in each page.
  - **Lessons several robots share** have theirs in the folder named like the shared lessons
    (`lessons/rebuilt_2026/`, `lessons/reefscape_2025/`). When a lesson teaches the same thing as Horse's, use Horse's visual again:
    `export { GiantRobot } from '../horse/06-bumpers'`. Shared text fills in each robot's own facts:
    `{{Robot}}` and the others come from `names:` in that robot's lessons.yml.
  - Wrap it in `<Frame>` (`lessons/Frame.tsx`) and describe it in words with `aria-label`. Respect
    reduced motion: `useCalm()` while drawing, `calm()` only in clicks and effects. Colors, arrows and
    labels come from `figure/art.tsx`; field geometry and motor physics from `model/` (tested).
  - Never show the line to write or the robot's tuned gains, and **check the team's code before you
    explain its behavior**: for example, Horse's intake commands don't reserve the intake.
  - A lesson with a closed loop or a motion profile also gets a **tuner** for its own (made-up)
    mechanism: a `<Simulator>` around a `<Bench>`, with `useTuning` for the gain boxes. Its
    "Step by step" tab unlocks one gain at a time (`simulator/guide.ts`). Every tuner shows all seven
    gains, and the physics has friction and delay, so measure what each step claims before writing it.
    Lesson 24 (slide) and lesson 33 (flywheel, volts or amps) are good examples.
  - Run `npm run build` after changing one. The dev site hides errors that only happen when pages are
    drawn on the server, such as using `window`.
- **Tests for each lesson (Check my lesson)**, in tracks with `"tests": true` in course.json (all six
  robots). They're JUnit 5 tests in the student repo, where students can read them.
  - Classes in `final-src/src/test/java/first/robot/lessons/`, each test tagged with its lesson id
    (`@Tag("02-logging")`). Each `@DisplayName` says what the code must do, never how to write it, and
    each assertion message is a nudge a student can act on. The IDE shows both. Untagged classes there
    are shared helpers (pretend motors and benches such as `RedSuperBench`).
  - Test the robot's behavior, as written: no test-only seams or helpers in robot code, and any correct
    answer passes. Other correct answers live in `<course>/alternates/<lesson>/*.patch`, and `tests`
    requires them to pass too. A lesson whose effect only shows after a later one is checked by that
    lesson's tests (for example, align fixes show only once all four align lessons are done).
  - `shared/test-support/` in training-templates (copied into those tracks' snapshots) has `LessonTest` (HAL
    started, sim time paused, the scheduler and Driver Station reset before each test; `enable`,
    `loops`, `seconds`), `SimRobot` (one shared `Robot`), `Peek` (private fields and static
    methods), `Pretend` (reloads `first.robot.*` as another robot type, or as real hardware),
    `RealRobot` (builds the real robot in a child JVM and reports its parts) and `LogReceivers`
    (which AdvantageKit receivers a call adds).
  - `npm run training -- tests [course]` (in CI) runs each lesson's start snapshot: every earlier
    lesson's tests must pass (the lesson needs no later code) and its own must fail (they test the
    student's block). `final` must pass them all. It lists the lessons that have no tests yet.
  - In the IDE, **Check my lesson** (a button at the end of the lesson page in the pane, the status
    bar, a lens above each TODO) runs `./gradlew test -Plesson=<id>` in the sandbox's build queue.
    When everything passes, the server records the lesson in `.frc190/progress.json`, committed with
    the student's work, and the page shows ✓.
- **An AdvantageScope layout for each lesson with code to write**, in
  `courses/<course>/ascope/<lesson id>.json` (every robot). The IDE's AdvantageScope pane
  switches to it when the student opens that lesson, once: after that the arrangement is theirs.
  - The file is AdvantageScope's own **File > Export Layout** (desktop), so build it there: open a sim
    log of the lesson's finished code (or connect to the sim), arrange the tabs, export.
  - Show what the student's code just changed, using keys that exist **once that lesson is done**:
    later lessons' blocks are still TODOs then (in unit 1 the drive doesn't move yet). List them with
    `node tools/sim-smoke.mjs <copy of .generated/<course>/<next lesson>-start> --list .` (in training-templates)
  - Turnover, DoomSpiral, Poot, Redundancy and StackUp's layouts are generated:
    `python3 tools/ascope_layouts.py <course> <topics.txt>` writes them all and checks every
    key and type against a topic list (`sim-smoke.mjs .generated/<course>/final --list .`). Edit the
    script, not the JSON. Keys come from `final`, so a layout can show a mechanism before the lesson
    that wires it in (it stays empty until then).
  - course.json `ascope.liveMode` says how the keys are written. Horse's is `nt4-akit`
    (AdvantageScope's "NT4 (AdvantageKit)" mode), so keys read like a log file's: `/RealOutputs/…`, and
    a layout works on a real match log too. The IDE switches the pane to that mode.
  - `pages` publishes them to `static/training-ascope/<course>/` and lists the lessons still without
    one. The IDE (`Workspace.tsx`) sends them to Lite, which accepts them through
    `platform/advantagescope-lite/ide-layout.patch`.
- **What `pages --check` (run in CI) does.** It fails on an API reference that no longer exists (e.g.
  after a version bump), a broken `/api/how-to` demo, or a stale generated page; and in a track with
  `visuals: true`, on a lesson with no steps, or with a visual that's missing, unused or not described.
  In those tracks it also *warns* about an `idea` over 80 words (put detail in `more:`, a fold-out) and
  more than 4 steps in the last third of the track. There, each step's `why` folds to one line and the
  lesson's `unit` lights up a part in the header's drawing.
- **Runnable snippets**: in any page under `docs/`, start a fence with ` ```java run `. Statements
  don't need a class or `main`. Students can edit it, run it and reset it; nothing leaves their browser.
  - Put imports, variables and helper classes the reader doesn't need to see between
    `// #setup` and `// #endsetup`. `title="…"` names it; `input="4\nAda"` fills in what `Scanner` reads.
  - Robot code works too: WPILib's math, units and commands, `Logger.recordOutput` (draws the
    **Graph** tab), and `frc190.practice` (`Practice.run(seconds, () -> …)` is the 20 ms loop on fast
    time; `PracticeMotor` is a simulated motor).
  - `npm run training -- snippets [path]` runs them all, as CI does. A snippet has to run, and print what
    its `// Prints …` comments say. Mark one that shouldn't: `run fails` (doesn't compile),
    `run throws`, `run loops` (forever).
  - To run it locally: `platform/java-playground/build.sh`, then copy `dist` to `static/playground`.
- **API docs**: `npm run training -- apidocs` javadocs every library students use, at the pinned
  versions (WPILib, Phoenix 6, AdvantageKit, PathPlannerLib, delomboked GompeiLib), into
  `training/.generated/apidocs` and `static/apidocs`, with one search index (`index.json`). Rerun
  it after `bump`, `sync-vendordeps` or `bump-gompeilib` (they remind you). Students open them from the
  **📖 API docs** button in the site header (or Ctrl+Alt+Shift+H) on any page, from `<Api>` links,
  at `/api`, and in the IDE's 📖 Docs tab (Ctrl+Alt+Shift+H on a word). `/api/how-to` plays scripted
  lookups in the real search and viewer; the scripts are `src/components/apidocs/demos.json`
  (step types `think`, `search`, `pick`, `follow`, `point`, `read`; regions `title`, `declaration`,
  `inheritance`, `description`, `nested`, `fields`, `constructors`, `methods`, `inherited`,
  `details`, `search`, or a page `member` id). Keep demo examples to Foundations material.
- The finished code goes only to the mentors' `solutionsRepo`.
- Helpers for placing blocks: `tools/mark_student.py` (training-templates) (`mark`, `mark_body`, `mark_braced`,
  `mark_stmts`, `mark_parens`, `unmark`). After editing a ported robot's `final-src`, regenerate its
  `port-fixes.patch` (diff from a fresh `port_2k26.py` run) and check the re-port is identical.

**XRP and Foundations** use overlays (`lessons/<id>/files/` replace earlier files, because the code
changes shape between lessons). Overlay files may contain `#student <that lesson>` blocks; that
lesson's start applies its overlay with them stubbed.

## Open items

| Item | Status |
| --- | --- |
| **PathPlanner in the browser.** No official web build. Plan: try `flutter build web` on a fork with file I/O redirected to the workspace API; otherwise stream the desktop app over noVNC; otherwise a read-only path viewer. | 1-week spike, not started |
| **Toolchain-update PRs to existing student repos** after a WPILib bump (the GitHub App opens a PR that touches only the toolchain files; see "Updating WPILib"). | Done; tested on real GitHub 2026-12-10 |
| **Robot tracks** (one per robot: Horse, Turnover, DoomSpiral, StackUp, Redundancy, Poot), on current GompeiLib (`toolchain.json` `gompeilib`). **Done: Horse** (53 lessons), **Turnover** (97), **DoomSpiral** (79), **StackUp** (42), **Redundancy** (55) and **Poot** (59), all in the student-block format below. Turnover and DoomSpiral are 2k26-Robot-Code ported to 2027 by `tools/port-2k26-robot.sh <track> <robot>` (`tools/port_2k26.py` + `<track>/port-fixes.patch`, reproducible). The 2025 tracks are 2k25-Robot-Code rebuilt on GompeiLib by `tools/port-2k25-robot.sh <track>` (`tools/port_2k25.py` + `<track>/port-fixes.patch`; refresh a patch with `tools/regen-patch.sh <track>`). The old single-mechanism practice courses are in `training/archive/`. | Done |
| **Load test on the server.** Run the load test (setup page → Load test) with about 6 students and set `MAX_CONCURRENT_BUILDS`. | Needs the hardware |

Roadmap and order of work: [PLAN.md](./PLAN.md#not-started--in-progress). Done since the first draft: AdvantageScope Lite live data (via `advantagescope-lite/nt-url-override.patch`
and the IDE's 📈 button), a websocket Origin check, and a headless-Chrome pass over the IDE.
