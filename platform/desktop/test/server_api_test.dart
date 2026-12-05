import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:frc190_training/backend/server_api.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

/// A stand-in for the server's setup API (platform/server/src/setup.ts).
MockClient fakeServer({required List<http.Request> seen, String code = 'c0de', bool setupNeeded = true}) {
  return MockClient((req) async {
    seen.add(req);
    final cookieOk = req.headers['cookie'] == 'frc190_setup=$code';
    switch ((req.method, req.url.path)) {
      case ('GET', '/healthz'):
        return http.Response(jsonEncode({'ok': true, if (setupNeeded) 'setup': 'needed'}), 200);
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
      case ('POST', '/setup/export'):
        return http.Response(jsonEncode({'file': '{"format":"frc190-training-config"}'}), 200);
    }
    return http.Response('not found', 404);
  });
}

void main() {
  test('health: setup needed, up, down', () async {
    expect((await checkHealth(fakeServer(seen: []))).setupNeeded, true);
    expect((await checkHealth(fakeServer(seen: [], setupNeeded: false))).setupNeeded, false);
    final down = await checkHealth(MockClient((_) async => throw http.ClientException('refused')));
    expect(down.up, false);
  });

  test('signs in with the code, then sends the cookie', () async {
    final seen = <http.Request>[];
    final c = SetupClient(fakeServer(seen: seen), 'c0de');
    final s = await c.status();
    expect(s.githubSlug, 'frc-190-training');
    expect(s.done, true);
    expect(seen.first.url.queryParameters['code'], 'c0de');
    expect(seen.last.headers['cookie'], 'frc190_setup=c0de');
  });

  test('a wrong code says so', () async {
    final c = SetupClient(fakeServer(seen: []), 'wrong');
    expect(c.signIn(), throwsA(isA<SetupException>().having((e) => e.statusCode, 'status', 403)));
  });

  test('POSTs send our Origin, and server errors come back as messages', () async {
    final seen = <http.Request>[];
    final c = SetupClient(fakeServer(seen: seen), 'c0de');
    await c.saveTunnelToken('  eyJ...  ');
    expect(seen.last.headers['origin'], 'http://localhost:8787');
    expect(jsonDecode(seen.last.body), {'token': 'eyJ...'});
    expect(c.saveTunnelToken('bad'), throwsA(isA<SetupException>().having((e) => e.message, 'message', "That isn't a tunnel token.")));
  });

  test('export returns the file', () async {
    final c = SetupClient(fakeServer(seen: []), 'c0de');
    expect(await c.exportSetup('passphrase'), contains('frc190-training-config'));
  });

  test('browser links carry the code, and go to GitHub when asked', () {
    final c = SetupClient(fakeServer(seen: []), 'c0de');
    expect(c.browserUrl().toString(), 'http://localhost:8787/setup?code=c0de');
    expect(c.browserUrl(github: true).toString(), 'http://localhost:8787/setup?code=c0de&next=github');
  });

  test('setup status: what is still missing', () {
    final s = SetupStatus.fromJson({
      'org': 'Team-190',
      'tunnel': {'saved': false, 'reach': 'down'},
    });
    expect(s.githubSlug, isNull);
    expect(s.done, false);
  });
}
