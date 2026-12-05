# FRC 190 Training Server (desktop app)

The app people use to run the training server on Windows and Linux: start/stop, start at boot, the
setup steps (GitHub App, tunnel token, export/import), the optional settings (`.env`) and live logs.
The installers put it in the Start menu / applications menu; nothing goes on PATH.

| Page | Talks to |
| --- | --- |
| Server | The OS (below) for running / start at boot; `GET /healthz` for "answering" and "set up". |
| Setup | The server's setup API (`platform/server/src/setup.ts`), signed in with the setup code. "Connect GitHub" opens the browser (GitHub's manifest flow needs one). |
| Settings | `.env`, read and written through the helper; `lib/backend/env_file.dart` keeps comments and unknown keys. |
| Logs | Linux: `journalctl -u frc190-training`. Windows: `C:\ProgramData\FRC190Training\logs\*.log`. |

**The OS side** (`lib/backend/`):

- **Linux** (`linux_backend.dart`): `/usr/lib/frc190-training/frc190-training-ctl`
  (`platform/linux/`). Root-only actions run it through `pkexec`; the polkit policy
  `org.frc190.training.manage` remembers the password for a few minutes.
- **Windows** (`windows_backend.dart`): `frc190-training.exe app <op>`, the launcher one folder up
  (`platform/windows/launcher/app.go`). It answers one line of JSON and raises UAC itself when an
  action needs admin. It's a GUI-subsystem exe, so no console window flashes up.

`frc190-training-app --setup` opens on the Setup page (the installers do this after a first install).

## Develop

```sh
flutter pub get
flutter analyze && flutter test
flutter run -d linux      # or -d windows; without the server installed the controls say so
```

Release builds: `platform/linux/build-deb.sh` runs `flutter build linux` (or takes `APP_BUNDLE`);
the Windows app is built in CI (`flutter build windows`, job windows-installer) and goes into the
`.msi`. The Flutter version is pinned in `.github/workflows/training.yml` (`FLUTTER_VERSION`).
