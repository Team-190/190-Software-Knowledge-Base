/**
 * The tools that open as panes beside the code, like VS Code webview panels. Students open them by
 * hand (W button, command palette, WPILib view) and the IDE opens some by itself at the right
 * moment (sim start, opening a path), unless the student closed that tool before.
 */
export type ToolId = 'ds' | 'ascope' | 'docs' | 'pathplanner';

export type ToolContext = {
  /** The workspace has PathPlanner paths (src/main/deploy/pathplanner/). */
  hasPaths: boolean;
  /** A browser build of PathPlanner is deployed with the site (platform/pathplanner-web). */
  pathPlannerUrl?: string;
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
