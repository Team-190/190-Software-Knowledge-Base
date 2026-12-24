import type { TourStep } from './Tour';

export type TourContext = {
  /** A robot project (simulator, Driver Station, AdvantageScope) or a plain Java program (Run in a terminal). */
  robot: boolean;
  /** The file with `main` (or the robot's Main), relative to the project. */
  mainFile: string;
  /** Elastic and PathPlanner are deployed with this site. */
  elastic: boolean;
};

const fileName = (f: string) => f.split('/').pop() ?? f;

/**
 * The IDE tour, one step per part of the IDE, in the order a student meets them: the page around
 * VS Code, VS Code itself (files, the editor, IntelliSense, errors), running, lessons and checks,
 * saving, finding things, and the tools. Hands-on steps wait for the student to do it.
 */
export function ideTourSteps(ctx: TourContext): TourStep[] {
  const main = fileName(ctx.mainFile);
  const steps: (TourStep | false)[] = [
    {
      id: 'welcome',
      title: 'Welcome to the IDE',
      body: [
        "This is where you write code for every 190 training. It's **real VS Code**, the same editor WPILib installs on a laptop. It runs on the team's training server, so all you need is a browser.",
        'Your code lives in **your own GitHub repository**. The IDE saves it as you type, so you never lose work.',
        'This tour shows each part and has you try a few things. Press **Next**, or [[Esc]] to leave. You can take it again any time with the blue **Tour** button at the top.',
      ],
    },
    {
      id: 'bar',
      title: 'The bar along the top',
      target: { page: 'bar' },
      body: [
        "This bar belongs to the IDE page, not to VS Code. It decides **what's on screen**: your lesson, your code, and the tools.",
      ],
    },
    {
      id: 'back',
      title: 'Back to the knowledge base',
      target: { page: 'back' },
      body: [
        'Takes you back to the lesson you came from (or the site). Your work is already saved, so you can leave at any time.',
      ],
    },
    {
      id: 'views',
      title: 'Views',
      target: { page: 'views' },
      body: [
        ctx.robot
          ? '**Learn** puts the lesson beside your code. **Code** is just your code. **Drive**, **Tune** and **Paths** make room for the robot tools once you simulate.'
          : '**Learn** puts the lesson beside your code. **Code** is just your code, for when you need room.',
        'Each view remembers how you arrange it.',
      ],
    },
    {
      id: 'zones',
      title: 'Show and hide',
      target: { page: 'zones' },
      body: [
        '**Lesson** and **Code** show or hide each side. To resize, drag the thin line between them. Double-click the line to put it back.',
      ],
    },
    {
      id: 'lesson',
      title: 'The lesson',
      target: { page: 'lesson' },
      page: 'showLesson',
      body: [
        "These are the same lesson pages as on the site, without the site's menus. Links work. Your place on each page is kept.",
        'Use the arrows at the top of the lesson to go **back** and **forward**, like in a browser.',
      ],
    },
    {
      id: 'code',
      title: 'Your code: VS Code',
      target: { page: 'code' },
      page: 'showCode',
      body: [
        "Everything in this part is VS Code. If you've used it before, it works the way you know. If you haven't, the next steps go through it one piece at a time.",
      ],
    },
    {
      id: 'titlebar',
      title: 'Menu and search box',
      target: { vscode: 'titleBar' },
      body: [
        'The **☰** button at the top left has the usual menus: File, Edit, Selection, View, Go, Terminal.',
        'The box in the middle finds a file by name: click it, or press [[Ctrl+P]], and type part of the name.',
      ],
    },
    {
      id: 'activity',
      title: 'The activity bar',
      target: { vscode: 'activityBar' },
      body: [
        'The icons down the left side switch what the sidebar shows. From the top: **Explorer** (your files), **Search** (find text in every file), **Source Control** (the git history the IDE writes for you), and **Extensions**.',
        'Click the icon that is already selected to hide the sidebar, and click it again to bring it back.',
      ],
    },
    {
      id: 'explorer',
      title: 'The Explorer',
      target: { vscode: 'sidebar' },
      action: 'explorer',
      body: [
        "Every file in your project. Java code is under `src/main/java`. Click a folder's arrow to open it.",
        "Files outside `src` (like `build.gradle`) belong to the course and are **read-only**. That's on purpose: it keeps your project building.",
      ],
    },
    {
      id: 'open',
      title: 'Open a file',
      target: { vscode: 'sidebar' },
      body: [`Find \`${main}\` in the Explorer. Open the folders on its way, then click the file.`],
      wait: { event: (e) => e === `editor:${ctx.mainFile}`, doing: `open ${main}` },
    },
    {
      id: 'editor',
      title: 'The editor',
      target: { vscode: 'editor' },
      action: 'focusEditor',
      body: [
        'Your file opens here, with line numbers down the left. Each open file gets a **tab** along the top. A tab in *italics* is a preview: it gets replaced by the next file you click, unless you type in it or double-click it.',
        'A **●** on a tab means changes not saved yet. You rarely see it: the IDE saves about a second after you stop typing.',
      ],
    },
    {
      id: 'intellisense',
      title: 'Try it: IntelliSense',
      target: { vscode: 'editor' },
      body: [
        'Click at the end of any line in a method, press [[Enter]], and type `Sys`. A list pops up with what Java knows: **IntelliSense**. Use the arrow keys and [[Tab]] or [[Enter]] to pick, or keep typing.',
        "The list only shows what fits where you're typing. Press [[Ctrl+Space]] to ask for it, and [[Esc]] to close it. Then press [[Ctrl+Z]] until your file is back the way it was.",
      ],
      wait: { event: (e) => e === 'typed', doing: 'type something in the file' },
    },
    {
      id: 'squiggle',
      title: 'Try it: a red squiggle',
      target: { vscode: 'editor' },
      body: [
        'Make a mistake on purpose: delete a `;` at the end of a line. In a second or two, a **red squiggle** appears under the problem.',
        "Red squiggles mean the code won't compile. Yellow ones are warnings: it compiles, but something looks wrong.",
      ],
      wait: { event: (e) => e === 'error', doing: 'delete a semicolon and wait for the squiggle' },
    },
    {
      id: 'fix',
      title: 'Read it, then fix it',
      target: { vscode: 'editor' },
      body: [
        'Rest the mouse on the squiggle to read the message. It says what Java expected. Sometimes a **💡 light bulb** offers a fix: click it, or press [[Ctrl+.]].',
        'Now put the `;` back (or press [[Ctrl+Z]]). The squiggle goes away.',
      ],
      wait: { event: (e) => e === 'clean', doing: 'fix the line so the squiggle goes away' },
    },
    {
      id: 'problems',
      title: 'The Problems panel',
      target: { vscode: 'panel' },
      action: 'problems',
      body: [
        'Every error and warning in your project, file by file. Click one to jump to its line. The numbers next to ⓧ and ⚠ in the bottom left are the same counts.',
        'Start with the **first** error: one mistake (like a missing `}`) often causes several messages.',
      ],
    },
    {
      id: 'status',
      title: 'The status bar',
      target: { vscode: 'statusBar' },
      action: 'closePanel',
      body: [
        "Along the bottom. On the left: **FRC 190** (this project; click it to open another), the error counts, and the button that runs your code. On the right: **Check my lesson**, **Lesson**, and buttons for the tools.",
      ],
    },
    ctx.robot
      ? {
          id: 'simulate',
          title: 'Simulate your robot',
          target: { vscode: 'statusLeft' },
          body: [
            '**Simulate Robot Code** (or [[F5]]) builds your code and runs it on a simulated robot on the server. **Stop Simulation** (or [[Shift+F5]]) ends it.',
            'Build errors stop it from starting. The red squiggles show where.',
          ],
        }
      : {
          id: 'run',
          title: 'Try it: run your program',
          target: { vscode: 'statusLeft' },
          body: ['Click **▶ Run** in the status bar, or press [[F5]]. The IDE builds your program, then runs it in a terminal.'],
          wait: { event: (e) => e === 'ran' || e === 'build-failed', doing: 'press F5 to run the program' },
        },
    ctx.robot
      ? {
          id: 'ds',
          title: 'The Driver Station',
          target: { page: 'ds' },
          body: [
            'Like the real Driver Station: pick **Teleop**, **Auto** or **Test**, then **Enable**. [[Space]] disables the robot, like on the field. With **Drive** selected, the keyboard drives the robot (W A S D, Q and E to turn).',
            'Open the bar to see what the robot is putting out (motors, solenoids).',
          ],
        }
      : {
          id: 'terminal',
          title: 'The terminal',
          target: { vscode: 'panel' },
          action: 'terminal',
          body: [
            "Your program's output appears here. When it asks for input, click in the terminal, type, and press [[Enter]].",
            '[[Ctrl+C]] stops a program that won\'t end. [[F5]] runs it again (it stops the last run first), and [[Shift+F5]] stops it.',
          ],
        },
    {
      id: 'output',
      title: 'Build output',
      target: { vscode: 'panel' },
      action: 'output',
      body: [
        "The **Output** tab shows what the build said. If something won't build and the Problems panel is empty, look here. **BUILD FAILED** and the lines above it say why.",
        'The dropdown on the right of the panel switches between outputs, such as **WPILib** (builds) and **Check my lesson**.',
      ],
    },
    {
      id: 'todo',
      title: "Where you write: TODO",
      target: { vscode: 'editor' },
      action: 'closePanel',
      body: [
        "Each lesson marks the code you write with a comment like `// TODO(03-variables)`. Under it is a placeholder that does something harmless, so your project always runs.",
        'Above each TODO are two links: **Open lesson** shows its lesson beside the code, and **Check my lesson** tests it.',
      ],
    },
    {
      id: 'check',
      title: 'Check my lesson',
      target: { vscode: 'statusRight' },
      body: [
        "**Check my lesson** runs that lesson's tests on your code. They check what your code **does**, not how it's written, so any correct answer passes.",
        "Each check says ✓ or ✗, and why. A passed lesson gets a ✓ on its page and on your mentor's list. It's also at the end of every lesson page.",
      ],
    },
    {
      id: 'saving',
      title: 'Saving and GitHub',
      target: { vscode: 'statusLeft' },
      body: [
        'The IDE saves as you type and **commits to your GitHub repo for you** about once a minute, and whenever you run or check your code. The status bar flashes **Saved to GitHub** when it does.',
        'To save a moment with a name, open the command palette and run **Save Checkpoint**. To start a file over, run **Reset File to the Start of a Lesson**. Your old version stays in the history.',
      ],
    },
    {
      id: 'palette',
      title: 'The command palette',
      target: { vscode: 'palette' },
      action: 'palette',
      body: [
        '[[Ctrl+Shift+P]] opens the **command palette**: every command VS Code has, searchable. Type **FRC 190** or **WPILib** to see this IDE\'s own.',
        "[[Ctrl+P]] (no Shift) opens files by name instead. [[Esc]] closes either one.",
      ],
    },
    {
      id: 'search',
      title: 'Search every file',
      target: { vscode: 'sidebar' },
      action: 'search',
      body: [
        '[[Ctrl+Shift+F]] searches the text of every file. Use it to find where a method is used, or to find a TODO.',
        "To jump to where a name is defined, hold [[Ctrl]] and click it in the editor. [[F12]] does the same.",
      ],
    },
    {
      id: 'shortcuts',
      title: 'Keyboard shortcuts',
      target: { vscode: 'palette' },
      action: 'shortcuts',
      body: [
        "[[Ctrl+Alt+Shift+K]] lists this IDE's shortcuts. Pick one to run it. The tools all use [[Ctrl+Alt+Shift]] and a letter, because no editor or browser uses those keys.",
        'The **Keyboard Shortcuts** page in the training has the full list.',
      ],
    },
    {
      id: 'tools',
      title: 'Tools',
      target: { page: 'tools-menu' },
      action: 'closePalette',
      page: 'showCode',
      body: [
        ctx.robot
          ? `**Tools** opens the Driver Station, AdvantageScope${ctx.elastic ? ', Elastic' : ''}, PathPlanner (for robots with autos) and the API docs. They open in the **dock** on the right.`
          : '**Tools** opens the **API docs** in the dock on the right. It also lists every keyboard shortcut.',
        'Some tools open by themselves when needed. Close one with its **×** and it stays closed until you open it again.',
      ],
    },
    {
      id: 'docs',
      title: 'The API docs',
      target: { page: 'dock' },
      page: 'openDocs',
      body: [
        "The **API docs** describe every class you can use: Java's own, WPILib, and the team's libraries. Search here, or right-click a word in your code and pick **Look Up in API Docs** ([[Ctrl+Alt+Shift+H]]).",
        "Reading them is a skill. The **API docs tour** (the blue **Take the tour** button above the search) shows how, with five things to find yourself.",
      ],
    },
    ctx.robot && {
      id: 'ascope',
      title: 'AdvantageScope',
      target: { page: 'tools-menu' },
      page: 'closeDocs',
      body: [
        "When you simulate, **AdvantageScope** opens with graphs, the field and a 3D robot, set up for that lesson. It's how you see what your code is doing.",
      ],
    },
    {
      id: 'related',
      title: 'See also',
      target: { page: 'lesson' },
      page: 'showLesson',
      body: [
        'Many lessons have a **See also** box pointing to the same idea in another course: a Java page, an earlier lesson, another robot. Its links open in a **Related** tab in the dock, so your own lesson stays where it is.',
      ],
    },
    {
      id: 'narrow',
      title: 'On a small screen',
      target: { page: 'bar' },
      body: [
        'On a narrow window, the IDE shows one part at a time. Switch with the **Lesson**, **Code** and **Tools** tabs in this bar.',
      ],
    },
    {
      id: 'done',
      title: "That's the tour",
      target: { page: 'tour-button' },
      page: 'showLesson',
      body: [
        "You've seen every part of the IDE. If you forget where something is, take the tour again with this button.",
        ctx.robot ? 'Now back to your lesson.' : 'Now back to the lesson: next you write your first line of Java.',
      ],
    },
  ];
  return steps.filter((s): s is TourStep => Boolean(s));
}
