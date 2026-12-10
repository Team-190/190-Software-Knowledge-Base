import 'dart:async';
import 'dart:io';

import 'linux_backend.dart';
import 'windows_backend.dart';

/// What the server is doing, as far as this computer can tell.
enum ServerState { running, starting, stopped, failed, unknown }

/// What the operating system says about the server (the systemd unit on Linux, the startup task on
/// Windows). Whether it answers on its port, and whether it's set up, come from [Health].
class ServiceStatus {
  const ServiceStatus({required this.state, this.autostart, this.notices = const []});

  final ServerState state;

  /// Starts when the computer boots. Null when it can't be read.
  final bool? autostart;

  /// Things to show at the top of the Server page (Windows: "restart to finish installing WSL").
  final List<String> notices;
}

/// Thrown by a [Backend] when an action failed. [cancelled] is true when the admin prompt was
/// dismissed, which needs no error message.
class BackendException implements Exception {
  BackendException(this.message, {this.cancelled = false});
  final String message;
  final bool cancelled;
  @override
  String toString() => message;
}

/// What the installed version is and whether a newer one has been published.
class UpdateInfo {
  const UpdateInfo({required this.current, required this.latest, required this.available});
  final String current;
  final String latest;
  final bool available;
}

/// A running log follower.
class LogFollower {
  LogFollower(this.lines, this._stop);
  final Stream<String> lines;
  final Future<void> Function() _stop;
  Future<void> stop() => _stop();
}

/// The operating-system side of the app: everything that needs the service manager or admin
/// rights goes through here. Linux: the systemd unit, through
/// /usr/lib/frc190-training/frc190-training-ctl (pkexec). Windows: frc190-training.exe, the
/// launcher next to the app (UAC).
abstract class Backend {
  static Backend forThisPlatform() {
    if (Platform.isWindows) return WindowsBackend();
    if (Platform.isLinux) return LinuxBackend();
    throw UnsupportedError('Only Windows and Linux are supported');
  }

  /// "Windows" or "Linux".
  String get platformName;

  /// What the OS calls an admin, for messages ("an administrator's password"), or null when the
  /// app's actions need none (Windows: the server's own account does the admin work).
  String? get adminPrompt;

  /// False when the server isn't installed here (the app was started from a build folder).
  bool get installed;

  Future<ServiceStatus> status();
  Future<void> start();
  Future<void> stop();
  Future<void> restart();
  Future<void> setAutostart(bool on);

  /// The code that unlocks the setup page. Starts the server and waits for it if needed (the first
  /// start downloads it: minutes). Needs admin.
  Future<String> setupCode();

  /// The overrides file (.env). Needs admin.
  Future<String> readEnv();
  Future<void> writeEnv(String contents);

  /// Log sources to choose from. The first is the server's log, which has everything the server
  /// does (Windows also keeps the installer's own files).
  List<String> get logSources;
  Future<LogFollower> followLogs(String source);

  /// Where config and logs live, for the About section.
  String get dataLocation;

  /// The folder with the log files, for the Logs page's Open log folder button.
  String get logFolder;

  /// Opens [logFolder] in Explorer or the desktop's file manager.
  Future<void> openLogFolder() async {
    final (exe, args) = Platform.isWindows ? ('explorer.exe', [logFolder]) : ('xdg-open', [logFolder]);
    // Explorer exits with 1 even when it worked, so only a failure to start counts.
    await Process.start(exe, args, mode: ProcessStartMode.detached);
  }

  /// Whether the app can update the server itself (Windows, from the repo's GitHub Releases).
  /// On Linux, updates come with `apt upgrade`. Either way the server also installs updates by
  /// itself every couple of minutes.
  bool get canUpdate => false;

  /// The version installed on disk now, when this platform can tell (Linux: the package writes it
  /// next to the app). An automatic update can replace the app while it runs; when this differs
  /// from the running version, the app restarts itself on the new one.
  String? installedVersion() => null;

  Future<UpdateInfo> checkForUpdate() => throw UnsupportedError('Updates come with the package manager here.');

  /// Starts installing the newest version. Either the running server installs it (byServer: no
  /// admin; the install closes this app), or this app downloads it (admin) and the installer waits
  /// for the app to quit, then reopens it.
  Future<UpdateStart> installUpdate() => throw UnsupportedError('Updates come with the package manager here.');

  /// Whether the Settings page shows the Windows-only WSL limits.
  bool get hasWslSettings => Platform.isWindows;
}

/// What Update started: the version, and whether the server is installing it by itself.
class UpdateStart {
  const UpdateStart(this.version, {this.byServer = false});
  final String version;
  final bool byServer;
}
