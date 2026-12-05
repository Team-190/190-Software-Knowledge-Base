import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import 'backend/backend.dart';
import 'backend/server_api.dart';

/// Everything the screens show, polled every few seconds, plus the actions they run.
class AppModel extends ChangeNotifier {
  AppModel(this.backend, {http.Client? client, this.pollEvery = const Duration(seconds: 3)}) : client = client ?? http.Client();

  final Backend backend;
  final http.Client client;
  final Duration pollEvery;

  ServiceStatus? service;
  Health health = const Health(up: false);
  String? statusError;

  /// The action running now ("Starting…"), to disable the buttons and show progress.
  String? busy;

  /// Set once someone unlocks setup with admin rights; kept for the rest of the session.
  SetupClient? setup;
  SetupStatus? setupStatus;
  String? setupError;

  Timer? _timer;
  bool _refreshing = false;
  DateTime _setupCheckedAt = DateTime.fromMillisecondsSinceEpoch(0);

  /// /setup/status asks GitHub and the tunnel each time, so it's checked less often.
  static const setupPollEvery = Duration(seconds: 10);
  bool _disposed = false;

  void startPolling() {
    _timer?.cancel();
    unawaited(refresh());
    _timer = Timer.periodic(pollEvery, (_) => refresh());
  }

  /// What to show as the server's state, combining the OS's view with /healthz.
  ServerState get state {
    final s = service?.state ?? ServerState.unknown;
    if (s == ServerState.running && !health.up) return ServerState.starting;
    if (s == ServerState.unknown && health.up) return ServerState.running;
    return s;
  }

  bool get setupNeeded => health.up && health.setupNeeded;

  Future<void> refresh() async {
    if (_refreshing || _disposed) return;
    _refreshing = true;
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
      if (setup != null && health.up && DateTime.now().difference(_setupCheckedAt) >= setupPollEvery) await _refreshSetup();
    } finally {
      _refreshing = false;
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
  /// worked (or the admin prompt was dismissed).
  Future<String?> run(String label, Future<void> Function() action) async {
    if (busy != null) return 'Busy: $busy';
    busy = label;
    notifyListeners();
    try {
      await action();
      return null;
    } on BackendException catch (e) {
      return e.cancelled ? null : e.message;
    } catch (e) {
      return e.toString();
    } finally {
      busy = null;
      _setupCheckedAt = DateTime.fromMillisecondsSinceEpoch(0); // show the result at once
      if (!_disposed) notifyListeners();
      unawaited(refresh());
    }
  }

  Future<String?> start() => run('Starting the server…', backend.start);
  Future<String?> stop() => run('Stopping the server…', backend.stop);
  Future<String?> restart() => run('Restarting the server…', backend.restart);
  Future<String?> setAutostart(bool on) => run(on ? 'Turning on start at boot…' : 'Turning off start at boot…', () => backend.setAutostart(on));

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
