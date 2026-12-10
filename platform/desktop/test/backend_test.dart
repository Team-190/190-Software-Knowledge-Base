import 'package:flutter_test/flutter_test.dart';
import 'package:frc190_training/backend/backend.dart';
import 'package:frc190_training/backend/linux_backend.dart';
import 'package:frc190_training/backend/windows_backend.dart';

void main() {
  group('Linux status', () {
    test('running and enabled', () {
      final s = LinuxBackend.parseStatusJson('{"active":"active","enabled":"enabled","setup":"unknown"}');
      expect(s.state, ServerState.running);
      expect(s.autostart, true);
    });
    test('stopped and disabled', () {
      final s = LinuxBackend.parseStatusJson('{"active":"inactive","enabled":"disabled","setup":"unknown"}');
      expect(s.state, ServerState.stopped);
      expect(s.autostart, false);
    });
    test('starting, failed, not installed', () {
      expect(LinuxBackend.parseStatusJson('{"active":"activating","enabled":"enabled"}').state, ServerState.starting);
      expect(LinuxBackend.parseStatusJson('{"active":"failed","enabled":"enabled"}').state, ServerState.failed);
      final missing = LinuxBackend.parseStatusJson('{"active":"inactive","enabled":"not-found"}');
      expect(missing.autostart, isNull);
    });
  });

  group('Windows launcher replies', () {
    test('status', () {
      final j = WindowsBackend.parseAppReply('{"ok":true,"status":{"task":"Running","autostart":false,"restartPending":true,"wslInstalled":true}}', 0, '');
      final s = WindowsBackend.parseStatus(j);
      expect(s.state, ServerState.running);
      expect(s.autostart, false);
      expect(s.notices, hasLength(1));
    });
    test('an automatic update in progress shows a notice', () {
      final s = WindowsBackend.parseStatus({
        'status': {'task': 'Running', 'wslInstalled': true, 'updating': '1.0.420'},
      });
      expect(s.notices.single, contains('1.0.420'));
      expect(WindowsBackend.parseStatus({'status': {'task': 'Running', 'wslInstalled': true}}).notices, isEmpty);
    });
    test('task states', () {
      ServerState of(String task) => WindowsBackend.parseStatus({
        'ok': true,
        'status': {'task': task},
      }).state;
      expect(of('Ready'), ServerState.stopped);
      expect(of(''), ServerState.unknown);
    });
    test('errors and a dismissed UAC prompt', () {
      expect(
        () => WindowsBackend.parseAppReply('{"ok":false,"error":"nope"}', 1, ''),
        throwsA(isA<BackendException>().having((e) => e.message, 'message', 'nope').having((e) => e.cancelled, 'cancelled', false)),
      );
      expect(
        () => WindowsBackend.parseAppReply('{"ok":false,"error":"cancelled","cancelled":true}', 1, ''),
        throwsA(isA<BackendException>().having((e) => e.cancelled, 'cancelled', true)),
      );
      expect(() => WindowsBackend.parseAppReply('', 2, 'usage: ...'), throwsA(isA<BackendException>().having((e) => e.message, 'message', 'usage: ...')));
    });
    test('uses the last line (anything printed before the JSON is ignored)', () {
      final j = WindowsBackend.parseAppReply('Starting.\n{"ok":true,"output":"abc"}', 0, '');
      expect(j['output'], 'abc');
    });
  });
  test('Windows update check: reads the launcher\'s update-check answer', () {
    final j = WindowsBackend.parseAppReply('{"ok":true,"update":{"current":"1.0.300","latest":"1.0.305","available":true}}', 0, '');
    final u = WindowsBackend.parseUpdate(j);
    expect((u.current, u.latest, u.available), ('1.0.300', '1.0.305', true));
  });
}
