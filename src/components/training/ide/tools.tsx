/**
 * The tools beside the code: the Driver Station is the bar along the bottom, the others are tabs in
 * one dock. Students open them by hand (the dock's + button, VS Code's status bar and command
 * palette) and the IDE opens some by itself at the right moment (sim start, opening a path), unless
 * the student closed that tool before.
 */
export type ToolId = 'ds' | 'ascope' | 'elastic' | 'docs' | 'pathplanner';

export type ToolContext = {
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
    available: () => true,
  },
  {
    id: 'ascope',
    title: 'AdvantageScope',
    icon: 'graph-line',
    description: 'Live plots, field and 3D views of the running simulator',
    available: () => true,
    popOut: true,
  },
  {
    id: 'elastic',
    title: 'Elastic',
    icon: 'dashboard',
    description: 'The drive team dashboard: pick an auto, watch values live',
    available: (ctx) => Boolean(ctx.elasticUrl),
    popOut: true,
  },
  {
    id: 'pathplanner',
    title: 'PathPlanner',
    icon: 'map',
    description: "Edit this robot's autonomous paths",
    available: (ctx) => ctx.hasPaths && Boolean(ctx.pathPlannerUrl),
    popOut: true,
  },
  {
    id: 'docs',
    title: 'API Docs',
    icon: 'book',
    description: 'Search WPILib, vendor and GompeiLib javadoc',
    available: () => true,
  },
];

export const toolById = (id: ToolId): Tool => TOOLS.find((t) => t.id === id)!;
