# FRC 190 Software Knowledge Base

Team 190's software knowledge base and training platform. It has reference material on the full
stack of competition robot software (Java, robot code architecture, controls, networking, vision
and localization, and engineering practices). It also has hands-on trainings, where students write
real robot code in a built-in browser IDE and simulate it on the team's server.

Built with [Docusaurus](https://docusaurus.io/) and published at
[frc190code.com](https://frc190code.com).

## Structure

Content lives under `docs/`, organized into sections that build on each other:

* **FRC Hardware** — the roboRIO/SystemCore and the rest of the robot's electrical stack
* **Java** — fundamentals, control flow, OOP, data structures, advanced concepts
* **190 Robot Code** — lifecycle, architecture, hardware abstraction, subsystem state management,
  logging, and GompeiLib
* **Controls** — open loop, closed loop, motion profiling, motors/commutation, and hardware
  communication protocols
* **Networking** — IP addressing, ports/transport, DNS, the robot's network and debugging it
* **Vision & Localization** — odometry, cameras, vision processing, coordinate frames, pose
  estimation, sensor fusion, latency
* **Software Engineering Practices** — git standards, code quality, team development,
  contributing guidelines, AI policy
* **Training** — the XRP Java Course, FRC Foundations, and one track per 190 robot (Horse,
  Turnover, DoomSpiral so far), taught in many small lessons that never give away the answer

The repository also holds:

| Path                                            | What                                                                                                                                                                                                                |
|-------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `docs/training/`                                | Lesson pages. Robot-track pages are generated from `training/<track>/lessons.yml`.                                                                                                                                  |
| `training/`                                     | Lesson code (Gradle projects), the WPILib version manifest (`toolchain.json`), and the snapshot / check / publish tool (`npm run training -- <command>`).                                                           |
| `platform/`                                     | The IDE backend that runs on the team's dedicated x86-64 server. See [`platform/README.md`](platform/README.md) for setup and lesson authoring, and [`platform/PLAN.md`](platform/PLAN.md) for the plan and status. |
| `src/components/training/`, `src/pages/ide.tsx` | The lesson components and the in-browser IDE.                                                                                                                                                                       |

Sidebar ordering and grouping is defined in `sidebars.ts`; it's the source of truth for how pages
relate to each other, not just the folder layout under `docs/`.

## Local Development

Install dependencies:

```
$ npm install
```

Start a local dev server (most changes hot-reload without a restart):

```
$ npm run start
```

Type-check the site:

```
$ npm run typecheck
```

Build the static site into `build/`:

```
$ npm run build
```

Compile every training lesson snapshot (needs JDK 25):

```
$ npm run training -- check
```

To run the IDE locally against a dev server with no GitHub or Docker, see
[`platform/README.md` § Local development](platform/README.md#local-development-no-github-no-docker).

## AI Disclosure Statement

AI platforms such as Claude Code and Google Gemini were used to aid in the creation of this document. As the AI Policy
was written after most of this document had been published, in lieu of PR based AI disclosure statements, this will
serve as the universal disclosure statement for this repository.