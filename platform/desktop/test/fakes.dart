import 'dart:async';
import 'dart:convert';

import 'package:frc190_training/backend/backend.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

/// Stands in for the OS side (systemd + pkexec, or the startup task + UAC).
class FakeBackend extends Backend {
  ServerState state = ServerState.stopped;
  bool autostart = true;
  final calls = <String>[];
  /// What installedVersion() answers (an automatic update replaced the app when it differs).
  String? installedOnDisk;
  @override
  String? installedVersion() => installedOnDisk;

  @override
  String get platformName => 'Test';
  @override
  String? get adminPrompt => 'admin';
  @override
  bool get installed => true;
  @override
  String get dataLocation => '/tmp';
  @override
  String get logFolder => '/tmp/logs';
  @override
  Future<void> openLogFolder() async => calls.add('open logs');
  @override
  List<String> get logSources => const ['Server'];

  @override
  Future<ServiceStatus> status() async => ServiceStatus(state: state, autostart: autostart);
  @override
  Future<void> start() async {
    calls.add('start');
    state = ServerState.running;
  }

  @override
  Future<void> stop() async {
    calls.add('stop');
    state = ServerState.stopped;
  }

  @override
  Future<void> restart() async => calls.add('restart');
  @override
  Future<void> setAutostart(bool on) async {
    calls.add('autostart $on');
    autostart = on;
  }

  @override
  Future<String> setupCode() async => 'c0de';
  @override
  Future<String> readEnv() async => '#MAX_CONCURRENT_BUILDS=4\n';
  @override
  Future<void> writeEnv(String contents) async => calls.add('env $contents');
  @override
  Future<LogFollower> followLogs(String source) async {
    calls.add('logs $source');
    return LogFollower(logLines.stream, () async => calls.add('logs stopped'));
  }

  final logLines = StreamController<String>.broadcast();

  /// Set to make this a backend that can update itself (Windows).
  UpdateInfo? updateInfo;
  @override
  bool get canUpdate => updateInfo != null;
  @override
  Future<UpdateInfo> checkForUpdate() async {
    calls.add('update-check');
    return updateInfo!;
  }

  @override
  Future<UpdateStart> installUpdate() async {
    calls.add('update');
    return UpdateStart(updateInfo!.latest, byServer: updateByServer);
  }

  /// installUpdate answers that the server is installing it (the Windows app with the server on).
  bool updateByServer = false;
}

/// A stand-in for the server's setup API (platform/server/src/setup.ts).
MockClient fakeServer({required List<http.Request> seen, String code = 'c0de', bool setupNeeded = true, List<String>? people}) {
  final onNow = people ?? [];
  return MockClient((req) async {
    seen.add(req);
    final cookieOk = req.headers['cookie'] == 'frc190_setup=$code';
    switch ((req.method, req.url.path)) {
      case ('GET', '/healthz'):
        return http.Response(jsonEncode({'ok': true, if (setupNeeded) 'setup': 'needed', 'version': '1.0.99'}), 200);
      case ('GET', '/setup') when req.url.queryParameters['code'] != null:
        if (req.url.queryParameters['code'] != code) return http.Response('wrong', 403);
        return http.Response('', 302, headers: {'set-cookie': 'frc190_setup=$code; Max-Age=43200; Path=/setup; HttpOnly; SameSite=Lax', 'location': '/setup'});
      case ('GET', '/setup/status'):
        if (!cookieOk) return http.Response('no', 403);
        return http.Response(
          jsonEncode({
            'org': 'Team-190',
            'siteOrigin': 'https://frc190code.com',
            'apiOrigin': 'https://api.frc190code.com',
            'github': {'slug': 'frc-190-training', 'installed': true},
            'tunnel': {'saved': true, 'reach': 'this'},
          }),
          200,
        );
      case ('POST', '/setup/tunnel'):
        if (!cookieOk) return http.Response('no', 403);
        if (req.headers['origin'] != 'http://localhost:8787') return http.Response(jsonEncode({'error': 'origin not allowed'}), 403);
        final token = (jsonDecode(req.body) as Map)['token'];
        if (token == 'bad') return http.Response(jsonEncode({'error': "That isn't a tunnel token."}), 400);
        return http.Response(jsonEncode({'ok': true}), 200);
      case ('GET', '/setup/people'):
        if (!cookieOk) return http.Response('no', 403);
        return http.Response(
          jsonEncode({
            'people': [
              for (final login in onNow)
                {'login': login, 'name': login, 'mentor': false, 'since': 0, 'lastSeen': 0, 'active': true, 'projects': ['xrp'], 'connections': 1},
            ],
          }),
          200,
        );
      case ('GET', '/setup/students'):
        if (!cookieOk) return http.Response('no', 403);
        return http.Response(
          jsonEncode({
            'students': [
              for (final login in onNow) {'login': login, 'lastWrite': 0, 'bytes': 100, 'on': true},
              {'login': 'carol', 'lastWrite': 0, 'bytes': 100, 'on': false},
            ],
          }),
          200,
        );
      case ('GET', final p) when p.startsWith('/setup/students/') && p.endsWith('/log'):
        if (!cookieOk) return http.Response('no', 403);
        return http.Response(
          jsonEncode({
            'login': p.split('/')[3],
            'lines': [
              '2026-12-20T18:00:00.000Z is online (10.0.0.5)',
              '2026-12-20T18:00:05.000Z [horse] opened the project',
              '2026-12-20T18:01:00.000Z [horse] build failed (4 s): 1 error',
              '  src/main/java/first/robot/Robot.java:12: cannot find symbol',
              '2026-12-20T18:02:00.000Z [horse] build OK (3 s)',
            ],
          }),
          200,
        );
      case ('POST', '/setup/people/kick'):
        if (!cookieOk || req.headers['origin'] != 'http://localhost:8787') return http.Response('no', 403);
        onNow.remove((jsonDecode(req.body) as Map)['login']);
        return http.Response(jsonEncode({'ok': true, 'wasOn': true, 'saved': ['xrp']}), 200);
      case ('POST', '/setup/export'):
        return http.Response(jsonEncode({'file': '{"format":"frc190-training-config"}'}), 200);
    }
    return http.Response('not found', 404);
  });
}
