import 'dart:async';

import 'dart:io' show Platform, Process, ProcessStartMode, exit;

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import 'backend/backend.dart';
import 'backend/server_api.dart';

/// Everything the screens show, polled every few seconds, plus the actions they run.
class AppModel extends ChangeNotifier {
  AppModel(
    this.backend, {
    http.Client? client,
    this.pollEvery = const Duration(seconds: 3),
    void Function()? quit,
    this.appVersion = 'dev',
    void Function()? relaunch,
  }) : client = client ?? http.Client(),
       quit = quit ?? (() => exit(0)),
       relaunch = relaunch ?? _relaunchSelf;

  /// This app's version (main.dart's appVersion).
  final String appVersion;

  /// Starts the app again from its (new) files and quits this copy: after an automatic update
  /// replaced them while it was running (Linux: apt).
  final void Function() relaunch;
  bool _relaunching = false;

  static void _relaunchSelf() {
    Process.start(Platform.resolvedExecutable, const [], mode: ProcessStartMode.detached).then((_) => exit(0), onError: (_) {});
  }

  final Backend backend;
  final http.Client client;
  final Duration pollEvery;

  /// Closes the app (the update installer waits for that).
  final void Function() quit;

  /// The last update check (null until one has answered), or why it failed.
  UpdateInfo? update;
  String? updateError;
  bool checkingUpdate = false;

  /// Set once an update has been downloaded and handed to the installer.
  String? installingVersion;

  /// The server is installing installingVersion by itself (no UAC); this app stays open until then.
  bool installingByServer = false;

  ServiceStatus? service;
  Health health = const Health(up: false);
  String? statusError;

  /// The action running now ("Starting…"), to disable the buttons and show progress.
  String? busy;

  /// Start at boot as just asked for, shown while the change goes through.
  bool? pendingAutostart;

  /// What the app is waiting on, for the progress bar at the top of every page.
  String? get activity => busy ?? (checkingUpdate ? 'Checking for updates…' : null);

  /// Set once someone unlocks setup with admin rights; kept for the rest of the session.
  SetupClient? setup;
  SetupStatus? setupStatus;
  String? setupError;

  Timer? _timer;
  Future<void>? _refreshing;
  DateTime _setupCheckedAt = DateTime.fromMillisecondsSinceEpoch(0);

  /// /setup/status asks GitHub and the tunnel each time, so it's checked less often.
  static const setupPollEvery = Duration(seconds: 10);
  bool _disposed = false;

  void startPolling() {
    _timer?.cancel();
    unawaited(refresh());
    _timer = Timer.periodic(pollEvery, (_) => refresh());
    if (backend.canUpdate) unawaited(checkForUpdate());
  }

  Future<void> checkForUpdate() async {
    if (checkingUpdate || _disposed) return;
    checkingUpdate = true;
    notifyListeners();
    try {
      update = await backend.checkForUpdate();
      updateError = null;
    } catch (e) {
      updateError = e.toString();
    } finally {
      checkingUpdate = false;
      if (!_disposed) notifyListeners();
    }
  }

  /// Starts the update. Installed by the server: stay open (the install closes the app). Otherwise
  /// the app downloaded it (admin), so close it for the installer, which reopens it.
  Future<String?> installUpdate() async {
    final err = await run('Downloading the update (about 200 MB)…', () async {
      final u = await backend.installUpdate();
      installingVersion = u.version;
      installingByServer = u.byServer;
    });
    if (err == null && installingVersion != null && installingByServer) {
      notifyListeners();
    } else if (err == null && installingVersion != null) {
      notifyListeners();
      // Long enough to read the message; the installer waits up to a minute for us.
      Timer(const Duration(seconds: 4), quit);
    }
    return err;
  }

  /// What to show as the server's state, combining the OS's view with /healthz.
  ServerState get state {
    final s = service?.state ?? ServerState.unknown;
    if (s == ServerState.running && !health.up) return ServerState.starting;
    if (s == ServerState.unknown && health.up) return ServerState.running;
    return s;
  }

  bool get setupNeeded => health.up && health.setupNeeded;

  /// Polls the OS and the server. Joins a poll that's already running.
  Future<void> refresh() {
    if (_disposed) return Future.value();
    return _refreshing ??= _refresh().whenComplete(() => _refreshing = null);
  }

  /// A poll that starts after now: one already running may have read the state from before an
  /// action (that made start at boot look like it took two clicks).
  Future<void> refreshNow() async {
    final running = _refreshing;
    if (running != null) await running;
    await refresh();
  }

  Future<void> _refresh() async {
    try {
      final results = await Future.wait<Object?>([backend.status().then<Object?>((s) => s, onError: (Object e) => e), checkHealth(client)]);
      final s = results[0];
      if (s is ServiceStatus) {
        service = s;
        statusError = null;
      } else {
        statusError = s.toString();
      }
      health = results[1] as Health;
      final installed = backend.installedVersion();
      if (!_relaunching && appVersion != 'dev' && installed != null && installed != appVersion) {
        _relaunching = true;
        relaunch();
      }
      if (setup != null && health.up && DateTime.now().difference(_setupCheckedAt) >= setupPollEvery) await _refreshSetup();
    } finally {
      if (!_disposed) notifyListeners();
    }
  }

  Future<void> _refreshSetup() async {
    _setupCheckedAt = DateTime.now();
    try {
      setupStatus = await setup!.status();
      setupError = null;
    } catch (e) {
      setupError = e.toString();
    }
  }

  /// Runs an action with [label] shown as progress. Returns the error message, or null when it
  /// worked (or the admin prompt was dismissed). With [until], the progress stays up until a fresh
  /// status shows the action took effect (or [wait] runs out), so the page never shows the old
  /// state as if nothing happened.
  Future<String?> run(String label, Future<void> Function() action, {bool Function()? until, Duration wait = const Duration(seconds: 20)}) async {
    if (busy != null) return 'Busy: $busy';
    busy = label;
    notifyListeners();
    try {
      await action();
      if (until != null) {
        final deadline = DateTime.now().add(wait);
        while (!_disposed) {
          await refreshNow();
          if (until() || DateTime.now().isAfter(deadline)) break;
          await Future<void>.delayed(const Duration(seconds: 1));
        }
      }
      return null;
    } on BackendException catch (e) {
      return e.cancelled ? null : e.message;
    } catch (e) {
      return e.toString();
    } finally {
      busy = null;
      pendingAutostart = null;
      _setupCheckedAt = DateTime.fromMillisecondsSinceEpoch(0); // show the result at once
      if (!_disposed) notifyListeners();
      unawaited(refreshNow());
    }
  }

  Future<String?> start() => run(
    'Starting the server…',
    backend.start,
    until: () => service?.state == ServerState.running || service?.state == ServerState.failed,
  );

  /// Windows asks the server to stop and it takes up to about 30 seconds.
  Future<String?> stop() =>
      run('Stopping the server…', backend.stop, until: () => service?.state != ServerState.running, wait: const Duration(seconds: 45));
  Future<String?> restart() => run('Restarting the server…', backend.restart);
  Future<String?> setAutostart(bool on) {
    if (busy != null) return Future.value('Busy: $busy');
    pendingAutostart = on;
    return run(on ? 'Turning on start at boot…' : 'Turning off start at boot…', () => backend.setAutostart(on), until: () => service?.autostart == on);
  }

  /// Opens the folder with the server's log files in the file manager.
  Future<String?> openLogFolder() async {
    try {
      await backend.openLogFolder();
      return null;
    } catch (e) {
      return 'Couldn\'t open ${backend.logFolder}: $e';
    }
  }

  /// Gets the setup code (admin), starting the server if needed, and signs in to the setup API.
  Future<String?> unlockSetup() => run('Waiting for the server (the first start downloads it: a few minutes)…', () async {
    final code = await backend.setupCode();
    if (code.isEmpty) throw BackendException('The server hasn\'t made a setup code yet.');
    // The page can be a few seconds behind the code.
    for (var i = 0; i < 60 && !(await checkHealth(client)).up; i++) {
      await Future<void>.delayed(const Duration(seconds: 2));
    }
    final c = SetupClient(client, code);
    await c.signIn();
    setup = c;
    await _refreshSetup();
  });

  @override
  void dispose() {
    _disposed = true;
    _timer?.cancel();
    client.close();
    super.dispose();
  }
}
