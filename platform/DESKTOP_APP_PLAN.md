# Plan: one desktop app ("FRC 190 Training Server") replaces the CLI and Start menu commands

## Context
Today the server is controlled through commands:
- **Linux:** `/usr/bin/frc190-training` is on PATH, and a terminal `.desktop` entry runs `sudo frc190-training status; setup`.
- **Windows:** the Start menu has a folder of 8 shortcuts (Set up, Start, Stop, Start at boot, Don't start at boot, Status, Config folder, Logs), each of which runs `frc190-training.exe <cmd>` in a console window.
- **Configuration:** you edit `.env` in nano or Notepad, and the setup steps happen on the `/setup` web page.

The user wants a real GUI application instead:
- It is the only thing in the Start menu or app launcher.
- Nothing is added to PATH.
- It can run, stop and configure the server, and do the setup steps.
- It ships as an installer `.exe` on Windows and as a `.deb` from the apt repo on Linux.

What stays the same: the background parts.
- The systemd unit on Linux, and the scheduled task, WSL distro and Go launcher on Windows.
- `start.sh` and `stop.sh`, and the server's setup API.

The GUI sits on top of these. The privileged work still goes through a helper binary, but the helper is no longer on PATH or in any menu.

## Toolkit: Flutter desktop (Windows + Linux)
- One Dart codebase builds both apps: a Windows exe, and a Linux GTK3 bundle.
- Flutter is already in the team's plans (the PathPlanner `flutter build web` spike).
- The app is new code in `platform/desktop/` (a Flutter project, package name `frc190_training`).
- Packages: `http`, `file_selector` (for export/import), `url_launcher` (to open the GitHub step in the browser) and `window_manager` (optional).

## App screens
1. **Server**
   - Shows the state (Running / Stopped / Starting) and whether it starts at boot.
   - Buttons: Start, Stop and Restart, plus a toggle for "Start automatically at boot" (the off switch for events).
   - Lists the local and LAN URLs.
   - Polls status every 3 seconds.
2. **Setup**: a checklist of the server's setup steps.
   - **GitHub:** a button opens `http://localhost:8787/setup?code=…` in the browser. GitHub's manifest flow needs a browser redirect, so this step can't happen inside the app.
   - **Tunnel token:** pasted into a field in the app, then sent to `POST /setup/tunnel`.
   - **Export / Import config:** a passphrase dialog and a native file picker, using `POST /setup/export` and `POST /setup/import`.
   - **Getting the setup cookie:** the app reads `setup-code` through the helper, which needs admin. It then calls `GET /setup?code=` with a Dart cookie jar, sends `Origin: http://localhost:8787` on every POST, and polls `/setup/status`.
3. **Settings**
   - A form for the `.env` keys from `.env.example`: SITE/API/ASCOPE origins, COOKIE_DOMAIN, GITHUB_ORG, GITHUB_MENTOR_TEAM, RUNNER_IMAGE and MAX_CONCURRENT_BUILDS.
   - On Windows only, it also shows WSL_MEMORY and WSL_PROCESSORS.
   - Unknown keys and comments in `.env` are kept.
   - Save writes the file through the helper and offers to restart the server.
4. **Logs**
   - A live log view with follow, pause and copy.
   - **Linux:** `journalctl -u frc190-training -f`, run through the helper.
   - **Windows:** tails `C:\ProgramData\FRC190Training\logs\{server,launcher,setup}.log`, which Users can already read. A dropdown picks the file.
5. A **Help/About** area: the version, a link to open the data folder, and an Uninstall hint.

## Privilege model: the GUI runs as the normal user, and the helper runs elevated
The helper takes a small JSON-in/JSON-out command set, and the Dart code calls it with `Process.run`. The commands are:
- `status --json`
- `start`, `stop`, `restart`
- `enable`, `disable`
- `setup-code`
- `env-get --json`, `env-set` (JSON on stdin)
- `logs --follow`

### Linux
- Rename `platform/linux/frc190-training` to `/usr/lib/frc190-training/frc190-training-ctl`, so it is no longer on PATH. Add the JSON and `env-*` subcommands, and remove `$EDITOR` and `setup`. People who SSH in can still run it by its full path, which the README will document.
- Add a polkit policy `/usr/share/polkit-1/actions/org.frc190.training.policy`:
  - The action runs `frc190-training-ctl` through `pkexec`.
  - It uses `auth_admin_keep`, so the password is asked once per session rather than once per click.
  - `status` works without root; it just leaves out the setup state.
- Replace `frc190-training.desktop` with a GUI entry: `Exec=/opt/frc190-training/app/frc190_training`, Terminal=false, Categories=Development;Education.
- The `.deb` becomes `Architecture: amd64` because it now contains a native Flutter binary. Add `libgtk-3-0` and `policykit-1 | polkitd, pkexec` to Depends.
  - The apt repo needs no other change beyond the architecture; `make-apt-repo.sh` already indexes whatever `.deb` it gets.

### Windows
- `frc190-training.exe` (Go) stays in `Program Files\FRC190Training` and stays off PATH.
- Add `status --json`, `env-get`, `env-set` and `setup-code` to `launcher/control.go`.
  - The Go code already has `withAdmin` (ShellExecute "runas"), which brings up UAC for admin-only commands.
  - The GUI runs these with no console window. Add a `--quiet` flag that skips `pauseIfDoubleClicked`, and launch the helper with `CREATE_NO_WINDOW`.
- In `installer/Package.wxs`, replace the 8-shortcut Start menu folder with **one** shortcut: "FRC 190 Training Server", pointing to `FRC190Training\app\frc190_training.exe`.
  - The Flutter Windows build output (the exe, `flutter_windows.dll` and the `data/` folder) is harvested into the MSI as a new component group.
  - `OpenSetupPage` (the custom action after first install) and the bundle's "Launch" button both open the GUI instead, which starts on the Setup screen.

## Files
- **New:** `platform/desktop/` (the Flutter app):
  - `lib/main.dart`, `lib/screens/{server,setup,settings,logs}.dart`
  - `lib/backend/{backend.dart,linux_backend.dart,windows_backend.dart,setup_client.dart}`
  - Platform runners in `linux/` and `windows/`, using the icons from `platform/branding/`.
  - Widget and unit tests in `test/`, covering parsing `.env` while keeping its comments, parsing status JSON, and the setup client's cookie and Origin handling (tested against a fake HTTP server).
- **Linux changes:**
  - `platform/linux/build-deb.sh`: run `flutter build linux --release` or take a prebuilt bundle dir, install it to `/opt/frc190-training/app/`, and install the polkit policy and the new `.desktop` file.
  - `debian/control.in`: the new architecture and Depends.
  - `debian/postinst`: point the hint at the app.
  - `platform/linux/frc190-training`: becomes `frc190-training-ctl`.
  - `test-deb.sh`: call the helper by its new path, and check that nothing was added to `/usr/bin`.
- **Windows changes:**
  - `platform/windows/launcher/{main.go,control.go}`: the JSON and env subcommands, plus `--quiet`.
  - `launcher_test.go`: tests for the env round trip and the status JSON.
  - `installer/Package.wxs`: the app files and the single shortcut.
  - `installer/Bundle.wxs`: the Launch target.
  - `test-installer.ps1`: check that the shortcut exists and that the app's exe is present.
- **CI** (`.github/workflows/training.yml`):
  - New `desktop` job on ubuntu: `flutter analyze` and `flutter test`.
  - `linux-package`: install Flutter, then `flutter build linux` before `build-deb.sh`.
  - `windows-installer`: `flutter build windows` on the Windows runner before `wix build`, because Flutter can't cross-compile to Windows.
  - `main.yml` (the apt publish step): add the Flutter build before `build-deb.sh`.
- **Docs:**
  - `platform/README.md` and `platform/PLAN.md` (the Linux install and Windows rows): describe the app instead of the commands.

## Verification
- `flutter test` and `flutter analyze` in `platform/desktop`, and `go test ./...` in `platform/windows/launcher`.
- **Linux, locally:**
  1. Run `build-deb.sh` and `sudo apt install ./out/*.deb`.
  2. Open "FRC 190 Training Server" from the app launcher.
  3. Start and stop the server, toggle start-at-boot, and save a `.env` change. Check that pkexec asks only once.
  4. On the Setup screen, paste a tunnel token, then export and re-import the config.
  5. Check that the log view follows the journal.
  6. Confirm with `which frc190-training` (expect nothing) and `ls /usr/bin | grep frc190` (expect nothing).
  7. Run `test-deb.sh` again with the renamed helper.
- **Windows:** CI's `test-installer.ps1` checks for the single shortcut and the app's files. On real hardware (already on the PLAN as open item 7), install the bundle, check that the app opens at the end of setup, and check that Start, Stop and UAC work.
