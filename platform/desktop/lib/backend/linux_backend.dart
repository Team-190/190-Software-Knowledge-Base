import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'backend.dart';

/// Linux: the frc190-training systemd unit, controlled through the package's helper. Anything that
/// needs root runs the helper through pkexec; the polkit policy (org.frc190.training.manage)
/// remembers the password for a few minutes, so a run of clicks asks once.
class LinuxBackend extends Backend {
  /// Written by build-deb.sh with the package version.
  static const versionFile = '/opt/frc190-training/version';

  @override
  String? installedVersion() {
    try {
      final v = File(versionFile).readAsStringSync().trim();
      return v.isEmpty ? null : v;
    } catch (_) {
      return null;
    }
  }

  LinuxBackend({
    this.ctl = '/usr/lib/frc190-training/frc190-training-ctl',
    this.elevate = 'pkexec',
    this.logFile = '/var/log/frc190-training/server.log',
    this.logGroups,
  });

  final String ctl;

  /// Everything the server logs (the service writes it; the journal has the same lines).
  final String logFile;

  /// Runs a command as root (tests use a stand-in).
  final String elevate;

  /// The user's groups, for whether [logFile] is readable without root (null: ask `id -Gn`).
  final List<String>? logGroups;

  @override
  String get platformName => 'Linux';

  @override
  String get adminPrompt => "an administrator's password";

  @override
  bool get installed => File(ctl).existsSync();

  @override
  String get dataLocation => '/etc/frc190-training (settings), /var/lib/frc190-training (setup), $logFile (log)';

  @override
  String get logFolder => File(logFile).parent.path;

  bool get _isRoot => Platform.environment['USER'] == 'root' || _uid == 0;
  static final int? _uid = () {
    try {
      final r = Process.runSync('id', ['-u']);
      return int.tryParse((r.stdout as String).trim());
    } catch (_) {
      return null;
    }
  }();

  /// Runs the helper (as root through pkexec when [admin]) and returns its output.
  Future<String> _run(List<String> args, {bool admin = true, String? stdin}) async {
    if (!installed) throw BackendException('The training server isn\'t installed on this computer.');
    final exe = admin && !_isRoot ? elevate : ctl;
    final argv = admin && !_isRoot ? [ctl, ...args] : args;
    final p = await Process.start(exe, argv);
    if (stdin != null) p.stdin.write(stdin);
    await p.stdin.close();
    final out = p.stdout.transform(utf8.decoder).join();
    final err = p.stderr.transform(utf8.decoder).join();
    final code = await p.exitCode;
    if (code == 0) return out;
    // pkexec: 126 = the password dialog was dismissed, 127 = not allowed.
    if (admin && !_isRoot && code == 126) throw BackendException('Cancelled', cancelled: true);
    if (admin && !_isRoot && code == 127) {
      throw BackendException('Not allowed: this needs $adminPrompt.');
    }
    final msg = (await err).trim();
    throw BackendException(msg.isEmpty ? 'Failed (exit code $code)' : msg);
  }

  @override
  Future<ServiceStatus> status() async {
    final out = await _run(['status', '--json'], admin: false);
    return parseStatusJson(out);
  }

  /// `frc190-training-ctl status --json`: {"active": "...", "enabled": "...", "setup": "..."}.
  static ServiceStatus parseStatusJson(String out) {
    final j = jsonDecode(out) as Map<String, dynamic>;
    final state = switch (j['active']) {
      'active' || 'reloading' => ServerState.running,
      'activating' => ServerState.starting,
      'deactivating' || 'inactive' => ServerState.stopped,
      'failed' => ServerState.failed,
      _ => ServerState.unknown,
    };
    final enabled = switch (j['enabled']) {
      'enabled' || 'enabled-runtime' || 'static' => true,
      'disabled' || 'masked' => false,
      _ => null,
    };
    return ServiceStatus(state: state, autostart: enabled);
  }

  @override
  Future<void> start() => _run(['start']);
  @override
  Future<void> stop() => _run(['stop']);
  @override
  Future<void> restart() => _run(['restart']);
  @override
  Future<void> setAutostart(bool on) => _run([on ? 'enable' : 'disable']);

  @override
  Future<String> setupCode() async => (await _run(['setup-code'])).trim();

  @override
  Future<String> readEnv() => _run(['env-get']);
  @override
  Future<void> writeEnv(String contents) => _run(['env-set'], stdin: contents);

  @override
  List<String> get logSources => const ['Server'];

  @override
  Future<LogFollower> followLogs(String source) async {
    if (!installed) throw BackendException('The training server isn\'t installed on this computer.');
    // The log is group adm (as /var/log is on Ubuntu): its members read it without a password.
    final groups = logGroups ?? (await Process.run('id', ['-Gn'])).stdout.toString().split(RegExp(r'\s+'));
    final direct = _isRoot || groups.contains('adm');
    final Process p;
    if (direct) {
      p = await Process.start('tail', ['-n', '200', '-F', logFile]);
    } else {
      // Runs as root: we can't signal it, so it stops when we close its stdin.
      p = await Process.start(elevate, [ctl, 'logs']);
    }
    final controller = StreamController<String>();
    var stopped = false;
    p.stdout.transform(utf8.decoder).transform(const LineSplitter()).listen(controller.add);
    p.stderr.transform(utf8.decoder).transform(const LineSplitter()).listen(controller.add);
    unawaited(
      p.exitCode.then((code) {
        if (!stopped && code == 126) controller.addError(BackendException('Cancelled', cancelled: true));
        controller.close();
      }),
    );
    return LogFollower(controller.stream, () async {
      stopped = true;
      if (direct) {
        p.kill();
      } else {
        await p.stdin.close();
      }
    });
  }
}
