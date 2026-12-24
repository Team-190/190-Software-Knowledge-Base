import type { PathPolicy } from './paths.js';

/**
 * VS Code (code-server) settings for a student's project. Two files, in the project's code-server
 * user-data dir:
 *
 * - Machine/settings.json: what the server decides, rewritten every time the sandbox starts. Its
 *   values win over the student's own settings. The sandbox is offline and the paths are the
 *   server's to know.
 * - User/settings.json: defaults written only if the file doesn't exist yet. The student may change
 *   them afterwards (theme, autosave, ...), like in their own VS Code.
 *
 * The JDT LS flags carry over what was learned with the old custom IDE (see the IntelliSense notes
 * in platform/README.md): an explicit heap, C1-only JIT for a fast warm-up in the 1.5-CPU sandbox,
 * Lombok, and an offline Gradle import that skips build/.
 */

export type JdkRuntime = { name: string; path: string; default?: boolean };

export type MachineSettingsOptions = {
  /** JDK the Java extension runs JDT LS on (unset: the extension's own JRE). */
  javaHome?: string;
  /** JDKs projects may compile against (`java.configuration.runtimes`). */
  runtimes: JdkRuntime[];
  /** JAVA_HOME for Gradle when JDT LS imports the project (team repos on WPILib 2025/2026: JDK 17). */
  gradleJavaHome?: string;
  /** Extra Gradle arguments for the import (local dev: the init scripts the runner image has in init.d). */
  gradleArguments?: string;
  /** JDT LS max heap, e.g. 700m. */
  lspMemory: string;
  /** What the student may edit: a course owns everything outside src/. */
  policy: PathPolicy;
};

/** Files a course owns (mirrors paths.ts): read-only in the editor, like the old IDE. */
const COURSE_READONLY = { '**': true };
const COURSE_WRITABLE = { 'src/**': true };
/** Team repos: the build and its dependencies (the offline sandbox couldn't download new ones). */
const TEAM_READONLY = {
  'build.gradle': true,
  'settings.gradle': true,
  'gradlew': true,
  'gradlew.bat': true,
  'gradle.properties': true,
  'vendordeps/**': true,
  'gradle/**': true,
  '.wpilib/**': true,
  '.github/**': true,
};

export function machineSettings(o: MachineSettingsOptions): Record<string, unknown> {
  return {
    // ---- Java (redhat.java) ----
    ...(o.javaHome ? { 'java.jdt.ls.java.home': o.javaHome } : {}),
    'java.jdt.ls.vmargs': `-XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xms64m -Xmx${o.lspMemory} -Dsun.zip.disableMemoryMapping=true`,
    'java.jdt.ls.lombokSupport.enabled': true,
    'java.jdt.ls.androidSupport.enabled': false,
    'java.server.launchMode': 'Standard',
    'java.configuration.runtimes': o.runtimes,
    'java.configuration.updateBuildConfiguration': 'automatic',
    'java.import.gradle.enabled': true,
    'java.import.gradle.offline.enabled': true,
    'java.import.gradle.wrapper.enabled': true,
    ...(o.gradleJavaHome ? { 'java.import.gradle.java.home': o.gradleJavaHome } : {}),
    ...(o.gradleArguments ? { 'java.import.gradle.arguments': o.gradleArguments } : {}),
    'java.import.maven.enabled': false,
    // Eclipse's .project/.classpath/.settings go in VS Code's storage, not the student's repo.
    'java.import.generatesMetadataFilesAtProjectRoot': false,
    'java.import.exclusions': ['**/node_modules/**', '**/.metadata/**', '**/archetype-resources/**', '**/META-INF/maven/**', '**/build/**'],
    'java.maven.downloadSources': false,
    'java.eclipse.downloadSources': false,
    'java.errors.incompleteClasspath.severity': 'ignore',
    'java.configuration.checkProjectSettingsExclusions': false,
    'java.help.firstView': 'none',
    'java.help.showReleaseNotes': false,
    'redhat.telemetry.enabled': false,
    // ---- offline sandbox: nothing to fetch or update ----
    'telemetry.telemetryLevel': 'off',
    'update.mode': 'none',
    'extensions.autoCheckUpdates': false,
    'extensions.autoUpdate': false,
    'extensions.ignoreRecommendations': true,
    'workbench.enableExperiments': false,
    'npm.fetchOnlinePackageInfo': false,
    // The sim's ports (halsim, NT4) open in the /ide page's tools, not as forwarded ports.
    'remote.autoForwardPorts': false,
    'remote.restoreForwardedPorts': false,
    // The runner user's login shell is bash (runner-image/Dockerfile); say so in case it isn't found.
    'terminal.integrated.defaultProfile.linux': 'bash',
    // The tools' shortcuts (Ctrl+Alt+Shift+<letter>) also work with the terminal focused, instead
    // of going to the shell. Added to VS Code's own list.
    'terminal.integrated.commandsToSkipShell': [
      'frc190.openDriverStation',
      'frc190.openAdvantageScope',
      'frc190.openElastic',
      'frc190.openPathPlanner',
      'frc190.openApiDocs',
      'frc190.showShortcuts',
      // A plain Java course's program runs in a terminal: F5 runs it again, Shift+F5 stops it.
      'frc190.run',
      'frc190.stopSim',
    ],
    // No AI features: nothing could reach them, and this is a place to learn to write the code.
    'chat.disableAIFeatures': true,
    // ---- git: the server commits and pushes (autosave); VS Code shows changes ----
    'git.autofetch': false,
    'git.openRepositoryInParentFolders': 'never',
    'git.showPushSuccessNotification': false,
    'github.gitAuthentication': false,
    // ---- what the student may edit, and what's hidden ----
    'files.readonlyInclude': o.policy === 'course' ? COURSE_READONLY : TEAM_READONLY,
    ...(o.policy === 'course' ? { 'files.readonlyExclude': COURSE_WRITABLE } : {}),
    'files.exclude': {
      '**/.git': true,
      '**/bin': true,
      '**/.gradle': true,
      '**/.DS_Store': true,
      '**/.classpath': true,
      '**/.project': true,
      '**/.settings': true,
      '**/.factorypath': true,
    },
    'files.watcherExclude': { '**/build/**': true, '**/bin/**': true, '**/.gradle/**': true },
  };
}

/** First-run defaults the student can change: close to a fresh WPILib VS Code. */
export const DEFAULT_USER_SETTINGS: Record<string, unknown> = {
  'workbench.startupEditor': 'none',
  'workbench.welcomePage.walkthroughs.openOnInstall': false,
  'workbench.tips.enabled': false,
  'workbench.colorTheme': 'Default Dark Modern',
  'workbench.secondarySideBar.defaultVisibility': 'hidden',
  'files.autoSave': 'afterDelay',
  'files.autoSaveDelay': 1000,
  'editor.tabSize': 2,
  'java.inlayHints.parameterNames.enabled': 'none',
  'java.completion.guessMethodArguments': 'insertBestGuessedArguments',
  'java.saveActions.organizeImports': false,
};
