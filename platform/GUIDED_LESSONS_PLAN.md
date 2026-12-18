# Guided-first lessons + built-in API docs

> **Revised again 2026-12-17.** Skills are gone: no `skills.yml`, no `skills:` on lessons, no `skills`
> command, no "New:" or "You've done this before" notes. Each lesson explains what it needs in its own
> words and has its own visual. Everything about skills below is history; [README](./README.md)
> ("Writing lessons") says how it works now.

> **Revised 2026-12-05 after review.** The first version was too busy for students, and splitting
> lessons into walkthroughs and assignments felt disjointed. Changes:
> - **One lesson format.** `guide`, `brief` and `mode` are gone; every lesson has `steps`. Guidance
>   fades because later lessons have fewer, broader steps, with `pages --check` warnings as
>   guardrails. No checkboxes, progress bars, refresher boxes or "Docs you'll need" lists.
> - **Docs from anywhere.** A **📖 API docs** button in the site header (and Ctrl/Cmd+Shift+D) opens
>   the drawer on every page. Lessons no longer embed docs tours (`<DocsTour>` was removed).
> - **`/api/how-to`** plays scripted lookups in the real search and viewer (search → pick → find the
>   member → how to read its signature), from `src/components/apidocs/demos.json`.
>
> The sections below describe the original plan; where they disagree, the revision wins.

## Context
Robot-track lessons (`training/<track>/lessons.yml` → `docs/training/<track>/*.mdx`) assume students already know how to find their way around the WPILib and vendor APIs. Hints name classes in backticks (`PhoenixUtil`, `AutoBuilder.followPath`), but no lesson links to an API doc. The web IDE has no hover or javadoc support, so "use your IDE's parameter hints" goes nowhere. Late lessons shrink to "Fill in the TODO in X" plus one hint.

**Goal:**
- The **first time** a student does something in a track, the lesson walks them through it step by step. It teaches *how to work it out*, including how to find and read the right API doc, and never gives the line itself (see the pedagogy memory).
- **Later** lessons that use the same skill are **assignments**: a short brief, acceptance criteria, and a link back to the walkthrough where they first learned it.
- Pinned, searchable, self-hosted API docs for every library students use. They appear on a standalone `/api` page, in a side panel inside lessons, and as a tab in the web IDE.

Decisions so far:
- Self-host javadoc at our pinned versions.
- Docs appear in all three places: the `/api` page, inside lessons, and in the IDE.
- Pilot on Horse, then convert the other six tracks.

---

## Part 1: API docs pipeline (build time)

**New subcommand `npm run training -- apidocs`**, written as `apidocs()` in `training/scripts/training.mjs`:

1. Get the sources jar for each library:
   - Libraries: WPILib (wpilibj, wpimath, wpiunits, wpiutil, ntcore, commandsv2, xrpVendordep), Phoenix6 `wpiapi-java`, `akit-java`, `PathplannerLib-java`, and `ChoreoLib-java`.
   - Use a small throwaway Gradle project generated from `training/shared/gradle` with a detached `sources` configuration. GradleRIO already knows the WPILib 2027 Maven repo. Probing it by hand 404'd, while the vendor sources and javadoc jars all returned 200.
   - Versions come from `training/toolchain.json` and `training/shared/vendordeps/*.json`.
2. Get GompeiLib sources from the checkout that `buildGompeilib()` already makes.
3. Run JDK 25 `javadoc` once per library into `training/.generated/apidocs/<lib>/`:
   - Use `-linkoffline` between libraries so that, for example, a `Rotation2d` on a Phoenix page links to *our* WPILib page.
   - Use `--add-stylesheet` to match the site theme, including dark mode.
   - Use `--add-script` for a tiny bridge that listens for `postMessage({anchor, highlight})` from the parent page so it can scroll to and highlight a section.
   - If generating from sources fails for a library, fall back to that library's published `-javadoc.jar`.
4. Merge every library's `type-search-index.js` and `member-search-index.js` into one file, `apidocs/index.json`, with entries of the form `{lib, pkg, cls, member, sig, url}`. Also write a `version.json` stamp.
5. Hook it in:
   - `bump`, `sync-vendordeps`, and `bump-gompeilib` print a reminder to rerun `apidocs`.
   - `.github/workflows/main.yml` builds it into `static/apidocs`, the same way it handles `static/maven`.
   - The `site` job in `training.yml` builds it so reference validation (Part 3) can run.

## Part 2: Docs UI (`src/components/apidocs/`)

- **`index.ts`** loads `/apidocs/index.json` once and caches it. It does fuzzy search (a small dependency such as `fuse.js`, or a hand-rolled prefix/camel-case matcher) and resolves short references like `TalonFX#setControl` or `AutoBuilder.followPath` to full entries.
- **`ApiSearch.tsx`** is a search box with library filter chips. Results are grouped as Classes and Members, and each result shows its signature and library.
- **`ApiViewer.tsx`** is a same-origin iframe of the javadoc page. Because it is same-origin, it can highlight the target anchor through the bridge script. In `tour` mode it overlays numbered callouts on page regions such as the class header, constructor summary, method summary, inherited methods, and parameter types.
- **`ApiDrawer.tsx`** is a slide-over panel (search plus viewer) opened from anywhere through React context. A provider is added in `src/theme/Root.tsx`, which needs to be created or extended.
- **`src/pages/api.tsx`** is the standalone page: search on the left, viewer on the right. It supports `?q=` and `?ref=` deep links.
- **Lesson components** are added to `src/components/training/index.ts`:
  - `<Api ref="TalonFX#setControl" />` renders as an inline code-styled link that opens the drawer at that member.
  - `<DocsTour ref="..." steps={[{region, say}]}/>` is an embedded viewer in tour mode, used in guided walkthroughs.
- **IDE** (`src/components/training/ide/Workspace.tsx`):
  - Add a **Docs** tab in the side pane that reuses `ApiSearch` and `ApiViewer`.
  - Add a Monaco context-menu action, "Look up in API docs" (Ctrl/Cmd+Shift+D). It searches for the identifier under the cursor. No language server is needed.
  - The tab also lists the current lesson's API references. They come from a generated per-lesson JSON or from the course data that `/api/courses` already returns.

## Part 3: Lesson model, guided vs assignment

**New file `training/shared/skills.yml`** holds a reusable skill catalog. Example ids: `robot-loop`, `akit-logger-setup`, `io-interface`, `io-sim-impl`, `talonfx-io`, `status-signals`, `cancoder`, `swerve-construct`, `command-factory`, `command-composition`, `trigger-binding`, `profiled-pid`, `state-machine`, `pathplanner-follow`, `auto-routine`, `vision-io`, `units-geometry`, `constants-records`, and so on. Each skill has:
- `title`
- `concept`: a short explanation, plus links to knowledge-base pages such as `docs/robot_code/HARDWARE_ABSTRACTION.md`
- `api`: a list of references
- `howto`: generic steps for working it out from the docs

**New fields in each `lessons.yml` entry.** The existing fields stay.
- `skills: [ids]`
- `guide:` an ordered list of `{do, why?, look?: <api ref>, tour?: [...], checkpoint?}`. These are concrete steps for *this* lesson, phrased as "find / decide / write", never the answer line. Example: "Open `TalonFX` in the docs. Its Method Summary has a method that takes a `ControlRequest`. Which control request class turns a velocity into motor output?"
- `brief:` a one-to-three-sentence assignment statement used when the lesson isn't guided.
- `mode: guided | assignment` (optional override)

**Changes to `pages()` in `training/scripts/training.mjs`:**
- Walk `course.lessons` in order. A skill's first appearance makes that lesson **guided** for that skill. A lesson with no new skills is an **assignment**. Mode is computed per track, so `shared-lessons.yml` entries need both `guide` and `brief`, because the same text can be first-use in one track and repeat use in another.
- **Guided page:**
  1. LessonHeader, with a "Walkthrough" badge
  2. The idea
  3. Where you'll work
  4. **Walkthrough**: a `<Walkthrough>` stepper, with one `<Step>` per guide item. Each step has a "Find it in the docs" `<Api>`/`<DocsTour>` and a checkpoint. There is an anchor `#skill-<id>` for each skill introduced.
  5. Hints
  6. Check
  7. Quiz
- **Assignment page:**
  1. LessonHeader, with an "Assignment" badge
  2. **Your assignment** (the `brief`), with acceptance criteria taken from `check`
  3. Where you'll work
  4. A **Refresher** box listing each skill with a link like `./<first-lesson-doc>#skill-<id>`, worded as "you did this in lesson 14, *Drive motors*"
  5. A **Docs you'll need** list of `<Api>` links (from the skills' and the lesson's `look` references)
  6. Hints, now at the end and collapsed
  7. Check
- **Validation** (fails CI through a new `pages --check` mode run in the `lessons` job):
  - every lesson in a converted track has at least one skill
  - every guided lesson has a `guide`
  - every assignment has a `brief`
  - every skill id exists
  - every `<Api ref>` and `look` resolves in `apidocs/index.json`, so version bumps catch renamed APIs
- **New subcommand `npm run training -- skills <track>`** prints a skill × lesson matrix for authors: where each skill is introduced and which lessons are untagged.
- **OVERVIEW tables** add a 🧭 (guided) or 📝 (assignment) marker per lesson link.

**New components** in `src/components/training/`: `Walkthrough.tsx` (with `Step`), `Refresher.tsx`, and `ApiList.tsx`. Styles go in `training.module.css`. `LessonHeader` gets a `mode` prop.

## Part 4: Teach reading API docs (Foundations)

- **New `docs/training/frc_foundations/READING_API_DOCS.mdx`**, inserted in `sidebars.ts` before the robot tracks. Every robot track's lesson 1 lists it as a prerequisite. Built around `<DocsTour>`, it covers:
  - anatomy of a javadoc page
  - searching
  - reading a signature: types, units, `Optional`, overloads
  - constructors vs static factories vs builders, such as `Gains.builder()`
  - interfaces and inherited methods
  - vendor patterns: CTRE `setControl(new …Request)`, StatusSignals, AdvantageKit `Logger`, PathPlanner `AutoBuilder`, and GompeiLib
- Short "find it" challenges: the student picks the right member in the viewer and the page checks the answer locally. It is self-check only, like `Quiz`.
- Light edits to `FROM_XRP_TO_FRC.mdx` and `TRAINING_OVERVIEW.mdx` to point at it and at `/api`.

## Part 5: Content, Horse pilot, then rollout

1. Draft a skill catalog for every Horse lesson and tag each lesson with `skills`.
2. Write a `guide` for each guided lesson. Expect around 20 to 30 of the 53. The rest get a `brief`.
3. Rewrite the hints so they point to docs (`<Api>`) instead of dropping class names. The last hint can still be specific.
4. Regenerate the pages, then review with the user and students. Adjust the components and catalog based on feedback.
5. Repeat for Turnover, DoomSpiral, Poot, Redundancy, and StackUp. The 2025 and 2026 `shared-lessons.yml` files get `guide` and `brief` together. The catalog grows as new skills appear (elevator, turret, superstructure graph, and so on).

Not changed: the XRP course, which already links javadoc; the Java student-block mechanism; snapshots; and the server.

## Critical files
- `training/scripts/training.mjs`: `pages()` (around line 420), the new `apidocs()` and `skills()`, and the CLI switch
- `training/shared/skills.yml` (new) and `training/horse/lessons.yml`, then the other tracks' YAML
- `src/components/training/{index.ts, LessonHeader.tsx, training.module.css}`, plus the new `Walkthrough`, `Refresher`, and `ApiList` components
- `src/components/apidocs/*` (new), `src/pages/api.tsx` (new), `src/theme/Root.tsx`
- `src/components/training/ide/Workspace.tsx` (Docs tab and Monaco action)
- `docs/training/frc_foundations/READING_API_DOCS.mdx` (new) and `sidebars.ts`
- `.github/workflows/main.yml` and `.github/workflows/training.yml`; `.gitignore` for `static/apidocs`
- `platform/README.md` ("Writing lessons") and `platform/PLAN.md`, to document `skills`, `guide`, `brief`, and `<Api>`

## Verification
- `npm run training -- apidocs`: confirm every library produces HTML, `index.json` has entries for `TalonFX`, `AutoBuilder`, `Logger`, `Rotation2d`, and a GompeiLib class, and cross-library links resolve locally.
- `npm run training -- pages horse --check` passes. Then deliberately break a reference to confirm it fails.
- `npm run training -- skills horse` shows no untagged lessons.
- `npm run typecheck`, `npm run build` (including the existing `edu.wpi.first` grep), and `npm run training -- check`. The Java code is unchanged, so this should stay green.
- `npm start`, then manually:
  - `/api` search, deep links, and dark mode
  - a guided Horse lesson: stepper, tours, and anchors
  - an assignment lesson: the refresher link lands on the right walkthrough step
  - the `<Api>` drawer
- `platform/server` `npm run dev:local` plus the site: in `/ide?course=horse&lesson=…`, check the Docs tab and that "Look up in API docs" on `TalonFX` opens the right page.
