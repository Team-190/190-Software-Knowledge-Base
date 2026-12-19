# AdvantageScope on lesson pages: spike results

> **Not used (2026-12-19).** The spike passed, but the lesson visuals keep their own drawings.
> AdvantageScope's place is the IDE's pane, with a layout per lesson (README "Writing lessons").
> `embed-source.patch` and `build.sh --web` were removed; this page records what was tried.

**Recommendation: go.** AdvantageScope Lite's own code runs inside a lesson page as a static copy, with no
server and no NetworkTables. The lesson's visual sends it a layout and its model's values, and it shows
them in its own Field, Line Graph and other tabs, with the same key tree an AdvantageKit log has.

Spike date: 2026-12-19. AdvantageScope `v27.0.0-beta-1` (the tag pinned in `training/toolchain.json`).
Checked in headless Chrome only; Firefox is not installed on the dev machine yet (see "Still to check").

## How it works

```
lesson page (frc190code.com/training/...)        AdvantageScope Lite (/advantagescope/?embed=1, iframe)
 visual (src/components/training/scope/, Phase 3)  main.ts (Lite's page)       hub (www/hub.html)
   ◀── {type:'ready'} ───────────────────────────── forwards ◀───────────────── EmbedSource created
   ─── {type:'layout', state: HubState} ─────────▶ "restore-state" ─────────▶ tabs + sidebar
   ─── {type:'schema', name, schema} ────────────▶ "live-data" ─────────────▶ /.schema/struct:<name>
   ─── {type:'values', t, entries:[...]} ────────▶ "live-data" ─────────────▶ log.put* at time t
   ─── {type:'reset'} ───────────────────────────▶ "live-data" ─────────────▶ empty log (schemas kept)
```

- `entries` are `{key, type, value}`, with `type` a WPILib NT type string: `boolean`, `double`,
  `string`, `double[]`, …, or `struct:Pose2d` / `struct:Pose2d[]` with the WPILib struct bytes as a
  `Uint8Array`. Structs go through AdvantageScope's own struct decoder, so a Pose2d shows up as
  `…/translation/x`, `…/rotation/value`, and so on, as in a real log.
- `t` is the visual's model clock in seconds, not wall time. The embed shows "live", following the
  newest `t`, and play/pause/scrub work as in AdvantageScope.
- Lite's page accepts messages only from its parent frame and only from the same origin. The hub
  accepts them only from Lite's page.

## The patch (`platform/advantagescope-lite/embed-source.patch`)

Applied by `build.sh` after `nt-url-override.patch`. 4 files, +170, all behind `?embed=1`:

- `src/hub/dataSources/EmbedSource.ts` (new): a `LiveDataSource` with no connection. It turns the page's
  messages into `Log` writes, the same calls `NT4Source` makes.
- `src/hub/hub.ts`: uses `EmbedSource` as the live source, and tells the page it's ready. Hides the app
  title, the menus, feedback, close, pop-out and add-tab buttons, and the docs tab. The lesson
  chooses the tabs; play, pause and the live lock stay.
- `src/main/lite/main.ts`: forwards the page's messages to the hub. No saved layout, and no
  "too small" overlay (it appears under 800×400). No beta or language prompts.
  **No `alert`/`confirm` at all**: a Field tab raises a coordinate-system `confirm` on first
  render, and on a lesson page that would block the whole page. They go to the console instead.
- `src/main/lite/assetLoader.ts`: reads the asset list from `assets/index.json`, because there is no
  `lite_server.py` to serve `/assets`.

`build.sh --web <out>` writes the static copy: Lite's page, bundles, `www/`, icons, the licenses, and
only the assets the lessons use (`Field2d_2026FRCFieldV2`, `Field2d_FRCEvergreen`, `Robot_FRCKitBot`),
plus `assets/index.json`. **14 MB** (the full Lite package is 128 MB: 33 MB of docs and 86 MB of
assets, mostly 3D models). The site workflow (`.github/workflows/main.yml`) builds it into
`static/advantagescope/`, which git ignores, like PathPlanner and Elastic.

## Go criteria

| Criterion | Result |
|---|---|
| Loads from the built site with no server and no internet | Pass. A plain static server; the page made no request to any other host. |
| A layout applies | Pass. Tabs, selected tab, sidebar collapsed, sources on the Field and Line Graph tabs. |
| A Pose2d and a number show live in a 2D Field and a Line Graph tab | Pass. The robot moves on the 2026 field; the graph shows the number, with units (rpm) from the key name. |
| Two embeds on one page stay smooth | Pass. 56–57 fps with both updating every frame (one embed: 57–59). |
| Chrome and Firefox | Chrome passes. **Firefox not checked yet.** |
| Size added to Pages | 14 MB. |

Test page: `platform/advantagescope-lite/embed-test.html` (how to run it is in its header comment).

## Still to check, and notes for Phase 3

- **Firefox.** Install it on the dev machine and run `embed-test.html`.
- **The 2025 field isn't in Lite's bundled assets.** Desktop AdvantageScope downloads it. The 2025
  tracks' layouts need it added to the web copy (from AdvantageScopeAssets), or they use the Evergreen field.
- **3D field.** The 2026 3D field is 18 MB and the robot models are 21 MB, so the web copy has none
  yet. The Field and Mechanism tabs cover the planned visuals. Add a model only if a visual needs 3D.
- **Layout files.** Write them with desktop AdvantageScope (Export Layout), not by hand. The state
  shapes are strict: for example, a Line Graph unit conversion is `{autoTarget, preset}`, and a wrong shape
  leaves the graph with no sources and no error.
- **Space.** The empty title-bar row stays at the top (about 30 px), and Lite keeps its own light/dark
  theme. Tighten both when the first lesson layout is in place.
- **Unloading.** Each embed is a full Lite app. `Scope.tsx` should mount it only near the viewport, as
  `useFrames` does, and the page should send nothing to a frame until it says `ready`.
