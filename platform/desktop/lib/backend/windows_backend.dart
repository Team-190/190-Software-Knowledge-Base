import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'backend.dart';

/// Windows: the "FRC190 Training Server" startup task and its WSL distro, controlled through
/// frc190-training.exe (the launcher, one folder up from the app). The launcher's `app` command
/// answers in JSON and asks for admin (UAC) itself when an action needs it.
class WindowsBackend extends Backend {
  WindowsBackend({String? launcher, String? dataDir})
    : launcher = launcher ?? _defaultLauncher(),
      dataDir = dataDir ?? '${Platform.environment['ProgramData'] ?? r'C:\ProgramData'}\\FRC190Training';

  final String launcher;
  final String dataDir;

  static String _defaultLauncher() {
    // Installed: C:\Program Files\FRC190Training\app\frc190-training-app.exe, launcher one up.
    final appDir = File(Platform.resolvedExecutable).parent;
    return '${appDir.parent.path}\\frc190-training.exe';
  }

  @override
  String get platformName => 'Windows';

  @override
  String? get adminPrompt => null;

  @override
  bool get installed => File(launcher).existsSync();

  @override
  String get dataLocation => dataDir;

  @override
  String get logFolder => '$dataDir\\logs';

  Future<Map<String, dynamic>> _app(String op, {List<String> args = const []}) async {
    if (!installed) throw BackendException('The training server isn\'t installed on this computer.');
    final r = await Process.run(launcher, ['app', op, ...args]);
    final out = (r.stdout as String).trim();
    return parseAppReply(out, r.exitCode, (r.stderr as String).trim());
  }

  /// The launcher's reply: {"ok": true, ...} or {"ok": false, "error": "...", "cancelled": bool}.
  static Map<String, dynamic> parseAppReply(String out, int exitCode, String stderr) {
    Map<String, dynamic>? j;
    try {
      j = jsonDecode(out.split('\n').last) as Map<String, dynamic>;
    } catch (_) {}
    if (j == null) {
      throw BackendException(stderr.isNotEmpty ? stderr : 'The launcher gave no answer (exit code $exitCode).');
    }
    if (j['ok'] != true) {
      throw BackendException((j['error'] as String?) ?? 'Failed', cancelled: j['cancelled'] == true);
    }
    return j;
  }

  @override
  Future<ServiceStatus> status() async => parseStatus(await _app('status'));

  static ServiceStatus parseStatus(Map<String, dynamic> j) {
    final s = (j['status'] as Map<String, dynamic>?) ?? const {};
    final task = (s['task'] as String?) ?? '';
    final state = switch (task) {
      'Running' => ServerState.running,
      'Ready' || 'Disabled' || 'Queued' => ServerState.stopped,
      _ => ServerState.unknown,
    };
    final notices = <String>[
      if (s['restartPending'] == true) 'Windows needs to restart to finish installing WSL. The server starts by itself after that.',
      if (s['wslInstalled'] == false) 'WSL isn\'t installed. Run frc190-training-setup.exe again: it includes WSL.',
      if ((s['updating'] as String?)?.isNotEmpty ?? false)
        'Updating to ${s['updating']} by itself. This window closes during the install: open the app again from the Start menu in a minute or two.',
    ];
    return ServiceStatus(state: state, autostart: s['autostart'] as bool?, notices: notices);
  }

  @override
  Future<void> start() => _app('start');
  @override
  Future<void> stop() => _app('stop');
  @override
  Future<void> restart() => _app('restart');
  @override
  Future<void> setAutostart(bool on) => _app(on ? 'enable' : 'disable');

  @override
  bool get canUpdate => installed;

  @override
  Future<UpdateInfo> checkForUpdate() async => parseUpdate(await _app('update-check'));

  static UpdateInfo parseUpdate(Map<String, dynamic> j) {
    final u = (j['update'] as Map<String, dynamic>?) ?? const {};
    return UpdateInfo(current: (u['current'] as String?) ?? '', latest: (u['latest'] as String?) ?? '', available: u['available'] == true);
  }

  /// The launcher downloads and checks the .msi itself (it takes no file from us), then starts the
  /// install in the background, waiting for this process ([pid]) to quit.
  @override
  Future<UpdateStart> installUpdate() async {
    final j = await _app('update', args: ['--pid', '$pid']);
    return UpdateStart((j['output'] as String?) ?? '', byServer: j['byServer'] == true);
  }

  @override
  Future<String> setupCode() async => ((await _app('setup-code'))['output'] as String).trim();

  @override
  Future<String> readEnv() async => (await _app('env-get'))['output'] as String;

  @override
  Future<void> writeEnv(String contents) async {
    // The elevated launcher can't read our stdin: hand it a file in our temp folder.
    final dir = await Directory.systemTemp.createTemp('frc190-env');
    final f = File('${dir.path}${Platform.pathSeparator}.env');
    try {
      await f.writeAsString(contents);
      await _app('env-set', args: ['--in', f.path]);
    } finally {
      await dir.delete(recursive: true);
    }
  }

  @override
  List<String> get logSources => const ['Server', 'Launcher', 'Install'];

  /// The launcher's logs are readable by every user: tail the file.
  @override
  Future<LogFollower> followLogs(String source) async {
    final name = switch (source) {
      'Launcher' => 'launcher.log',
      'Install' => 'setup.log',
      _ => 'server.log',
    };
    final file = File([dataDir, 'logs', name].join(Platform.pathSeparator));
    final controller = StreamController<String>();
    var pos = 0;
    var partial = '';
    var first = true;
    Timer? timer;
    var busy = false;

    Future<void> poll() async {
      if (busy || controller.isClosed) return;
      busy = true;
      try {
        if (!await file.exists()) {
          if (first) controller.add('(no $name yet: the server writes it when it first starts)');
          first = false;
          return;
        }
        final len = await file.length();
        if (len < pos) pos = 0; // rotated
        if (first && len > 64 * 1024) pos = len - 64 * 1024; // start with the last 64 KB
        first = false;
        if (len == pos) return;
        final raf = await file.open();
        try {
          await raf.setPosition(pos);
          final bytes = await raf.read(len - pos);
          pos = len;
          final text = partial + utf8.decode(bytes, allowMalformed: true);
          final lines = text.split(RegExp(r'\r?\n'));
          partial = lines.removeLast();
          lines.forEach(controller.add);
        } finally {
          await raf.close();
        }
      } catch (e) {
        controller.add('(can\'t read ${file.path}: $e)');
        timer?.cancel();
      } finally {
        busy = false;
      }
    }

    await poll();
    timer = Timer.periodic(const Duration(seconds: 1), (_) => poll());
    return LogFollower(controller.stream, () async {
      timer?.cancel();
      unawaited(controller.close()); // its future waits for a listener that may be paused
    });
  }
}
