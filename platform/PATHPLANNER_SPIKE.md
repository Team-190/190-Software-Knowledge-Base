# PathPlanner in the browser: spike results

**Recommendation: go.** PathPlanner's own Flutter app builds for the web with a small patch and runs
inside the training IDE as a tool pane, editing the student's real project files. The fallbacks in
PLAN.md #4 (noVNC streaming, a read-only viewer) aren't needed.

Spike date: 2026-12-07. PathPlanner commit `7fbd798` (its `2027` branch, matching PathplannerLib
`2027.0.0-alpha-4.1`), Flutter 3.41.9.

## How it works

```
IDE (frc190code.com/ide)                          PathPlanner (frc190code.com/pathplanner/, iframe)
 PathPlannerPane.tsx                               lib/web/workspace_bridge_web.dart
   ◀── {type:'pathplanner-ready'} ───────────────  on start
   ─── {type:'init', files:{path: text}} ───────▶  fills an in-memory FileSystem at /project
   ◀── {type:'write'|'delete', path, content} ───  diff of /project/src/main/deploy, every 1 s
   PUT/DELETE /api/workspaces/:course/file         (same save path as the editor: autosave, git,
                                                    read-only rules)
```

- PathPlanner already does all file I/O through an injected `package:file` `FileSystem`, so it runs
  on a `MemoryFileSystem` unchanged. No auth or networking in Flutter: the IDE does the I/O.
- Messages are accepted only from the same origin and from that one iframe, and the IDE only writes
  paths under `src/main/deploy/pathplanner/`.
- Opening a `.path` or `.auto` file in the IDE also opens the PathPlanner pane (unless the student
  closed it before). It's also in the W button, the command palette and the WPILib view.

## The patch (`platform/pathplanner-web/web-workspace.patch`)

11 files, +173/−28, all behind `kIsWeb`, so the desktop app is unchanged:

- `lib/web/workspace_bridge*.dart` (new): the bridge above, with a stub for desktop builds.
- `lib/web/platform.dart` (new): a `Platform` shim, because `dart:io`'s `Platform` throws in a
  browser. Six files switch `import 'dart:io'` to `hide Platform` and import the shim.
- `main.dart`: skip `window_manager`; on the web, use the bridge's file system and project `/project`.
- `log.dart`: console-only logging on the web (no app-support directory).
- `home_page.dart`: skip custom field images on the web.
- `custom_appbar.dart`: no window buttons or window dragging on the web.

Maintenance per PathPlanner bump: re-pin `toolchain.json` `pathplanner.commit` and rerun
`build.sh`. If the patch stops applying, regenerate it with `git diff -- lib` in `.src/`. Most hunks
are one-line import changes.

## Results against the go criteria

| Criterion | Result |
| --- | --- |
| Opens Horse's and Turnover's `deploy/pathplanner` projects | ✅ Both: paths, autos, settings, navgrid and the 2026 field. |
| Edit a path, and the file is saved to the workspace | ✅ A waypoint dragged in PathPlanner was written to `BACK_UP_SHOOT.path` in the student's working copy (`git status` showed it) and the open editor tab updated live. |
| The sim auto follows the edited path | ⚠️ Not run. The file the robot reads is the one PathPlanner wrote, so nothing new is involved, but nobody has watched it run. |
| Loads in < 10 s | ✅ The project shows in a few seconds on localhost. The build is 38 MB (CanvasKit and assets); `main.dart.js` is 3.8 MB. |
| Chrome + Firefox | ⚠️ Only headless Chrome was tested. |

## Known gaps

- **Number formatting churn.** On the web, Dart writes `2.0` as `2` (JavaScript numbers), so the
  first save rewrites those numbers. The JSON is equivalent and PathPlannerLib reads either form,
  but the diff is noisier than the desktop app's. A fix in PathPlanner's JSON writer would be small
  if it matters.
- **Fonts (fixed).** CanvasKit is self-hosted (`--no-web-resources-cdn`), and `build.sh` mirrors
  every fallback font Flutter can ask for (~170 woff2 files, ~9 MB) into `/pathplanner/fonts/` and
  sets `fontFallbackBaseUrl`, so nothing loads from `fonts.gstatic.com` (checked with it blocked).
- **Desktop-only features** that don't work in the pane: custom field images, telemetry (live robot
  pose from NT4), opening another project, and the update checker. Telemetry could go through the
  student's NT4 proxy later, the way AdvantageScope Lite does.
- **Edits made elsewhere** (for example a `git pull` of a laptop push) aren't sent into a
  PathPlanner that is already open. Closing and reopening the pane reloads them.
- **Selecting the opened path.** Opening `X.path` opens PathPlanner on the project, not directly on
  `X`; that needs one more bridge message.
