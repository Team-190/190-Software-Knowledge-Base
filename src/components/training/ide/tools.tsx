/**
 * The tools beside the code: the Driver Station is the bar along the bottom, the others are tabs in
 * one dock. Students open them by hand (the dock's + button, VS Code's status bar and command
 * palette) and the IDE opens some by itself at the right moment (sim start, opening a path), unless
 * the student closed that tool before.
 */
export type ToolId = 'ds' | 'ascope' | 'elastic' | 'docs' | 'pathplanner' | 'related';

export type ToolContext = {
  /** A robot project: false for a plain Java program (course.json "runtime": "java"), which has no simulator. */
  robot: boolean;
  /** A See also link has opened a page in the Related tab. */
  hasRelated: boolean;
  /** The workspace has PathPlanner paths (src/main/deploy/pathplanner/). */
  hasPaths: boolean;
  /** A browser build of PathPlanner is deployed with the site (platform/pathplanner-web). */
  pathPlannerUrl?: string;
  /** A browser build of Elastic is deployed with the site (platform/elastic-web). */
  elasticUrl?: string;
};

export type Tool = {
  id: ToolId;
  title: string;
  /** Codicon name (https://microsoft.github.io/vscode-codicons/). */
  icon: string;
  description: string;
  available: (ctx: ToolContext) => boolean;
  /** Can also open in its own browser window. */
  popOut?: boolean;
};

export const TOOLS: Tool[] = [
  {
    id: 'ds',
    title: 'Driver Station',
    icon: 'game',
    description: 'Enable the simulated robot, pick a mode, drive with a gamepad or the keyboard',
    available: (ctx) => ctx.robot,
  },
  {
    id: 'ascope',
    title: 'AdvantageScope',
    icon: 'graph-line',
    description: 'Live plots, field and 3D views of the running simulator',
    available: (ctx) => ctx.robot,
    popOut: true,
  },
  {
    id: 'elastic',
    title: 'Elastic',
    icon: 'dashboard',
    description: 'The drive team dashboard: pick an auto, watch values live',
    available: (ctx) => ctx.robot && Boolean(ctx.elasticUrl),
    popOut: true,
  },
  {
    id: 'pathplanner',
    title: 'PathPlanner',
    icon: 'map',
    description: "Edit this robot's autonomous paths",
    available: (ctx) => ctx.robot && ctx.hasPaths && Boolean(ctx.pathPlannerUrl),
    popOut: true,
  },
  {
    id: 'docs',
    title: 'API Docs',
    icon: 'book',
    description: 'Search WPILib, vendor and GompeiLib javadoc',
    available: () => true,
  },
  {
    id: 'related',
    title: 'Related',
    icon: 'references',
    description: 'A page a See also box links to, beside your lesson',
    available: (ctx) => ctx.hasRelated,
    popOut: true,
  },
];

export const toolById = (id: ToolId): Tool => TOOLS.find((t) => t.id === id)!;
