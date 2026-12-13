# FRC 190 Training (VS Code extension)

Preinstalled in the training server's runner image (`platform/runner-image/Dockerfile` builds it).
It runs in each student's code-server and gives them the WPILib-style commands that work on the
training server:

- **WPILib: Simulate Robot Code** (F5), **Debug Robot Code**, **Build Robot Code**, **Stop Simulation** (Shift+F5).
  Builds go through the server's build queue (`MAX_CONCURRENT_BUILDS`), not a local Gradle call.
- **Open Driver Station / AdvantageScope / PathPlanner / API Docs**: the tool panes beside VS Code
  on the `/ide` page. Status bar buttons open them too.
- **Save Checkpoint**, **Reset File to the Start of a Lesson**, **Apply Toolchain Update**, **Open Another Project…**.

It talks to the server over the unix socket in `$FRC190_CONTROL` (newline-delimited JSON; the
server side is `platform/server/src/control.ts`). The real `vscode-wpilib` extension isn't
installed: its Simulate, Deploy and tool commands expect a desktop WPILib install.

Build: `npm ci && npm run package` → `frc190-training.vsix`.

The W icon (`resources/wpilib.svg`) is WPILib's; see `resources/LICENSE-wpilib.md`.
