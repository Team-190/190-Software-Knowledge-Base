@TestOn('linux')
library;

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:frc190_training/backend/backend.dart';
import 'package:frc190_training/backend/linux_backend.dart';

/// Runs LinuxBackend against a stand-in for frc190-training-ctl (and for pkexec), as real
/// processes: arguments, stdin, exit codes and the log follower's stop-by-closing-stdin.
void main() {
  late Directory dir;
  late File calls;
  late String ctl;

  String script(String name, String body) {
    final f = File('${dir.path}/$name')..writeAsStringSync('#!/bin/sh\n$body\n');
    Process.runSync('chmod', ['+x', f.path]);
    return f.path;
  }

  setUp(() {
    dir = Directory.systemTemp.createTempSync('frc190-ctl');
    calls = File('${dir.path}/calls')..writeAsStringSync('');
    ctl = script('ctl', '''
echo "ctl \$*" >> "${dir.path}/calls"
case "\$1" in
  status) echo '{"active":"active","enabled":"disabled","setup":"unknown"}' ;;
  env-get) printf '#A=1\\nB=2\\n' ;;
  env-set) cat > "${dir.path}/env" ;;
  setup-code) echo "c0de" ;;
  start) if [ -f "${dir.path}/fail" ]; then echo "Job for frc190-training.service failed." >&2; exit 1; fi ;;
  logs) echo "line one"; echo "line two"; cat >/dev/null; echo "ctl logs stopped" >> "${dir.path}/calls" ;;
esac''');
  });
  tearDown(() => dir.deleteSync(recursive: true));

  LinuxBackend backend({String elevateBody = 'echo "elevated" >> "\$0.calls"; exec "\$@"'}) {
    final elevate = script('elevate-${elevateBody.hashCode}', elevateBody.replaceAll(r'$0.calls', '${dir.path}/calls'));
    return LinuxBackend(ctl: ctl, elevate: elevate, journalGroups: const ['users']);
  }

  List<String> log() => calls.readAsLinesSync();

  test('status runs the helper directly, without root', () async {
    final s = await backend().status();
    expect(s.state, ServerState.running);
    expect(s.autostart, false);
    expect(log(), ['ctl status --json']);
  });

  test('actions run the helper through pkexec', () async {
    final b = backend();
    await b.start();
    await b.setAutostart(false);
    expect(await b.setupCode(), 'c0de');
    expect(log(), ['elevated', 'ctl start', 'elevated', 'ctl disable', 'elevated', 'ctl setup-code']);
  });

  test('settings go in on stdin and come back out', () async {
    final b = backend();
    expect(await b.readEnv(), '#A=1\nB=2\n');
    await b.writeEnv('B=3\n');
    expect(File('${dir.path}/env').readAsStringSync(), 'B=3\n');
  });

  test("the helper's error message is shown", () async {
    File('${dir.path}/fail').writeAsStringSync('');
    expect(backend().start(), throwsA(isA<BackendException>().having((e) => e.message, 'message', 'Job for frc190-training.service failed.')));
  });

  test('a dismissed password dialog is "cancelled", not an error', () async {
    expect(backend(elevateBody: 'exit 126').start(), throwsA(isA<BackendException>().having((e) => e.cancelled, 'cancelled', true)));
    expect(backend(elevateBody: 'exit 127').start(), throwsA(isA<BackendException>().having((e) => e.cancelled, 'cancelled', false)));
  });

  test('not installed: says so instead of running anything', () async {
    final b = LinuxBackend(ctl: '${dir.path}/missing');
    expect(b.installed, false);
    expect(b.start(), throwsA(isA<BackendException>()));
  });

  test('logs: follows through pkexec, and stopping closes its stdin', () async {
    final f = await backend().followLogs('Server');
    expect(await f.lines.take(2).toList(), ['line one', 'line two']);
    await f.stop();
    for (var i = 0; i < 50 && !log().contains('ctl logs stopped'); i++) {
      await Future<void>.delayed(const Duration(milliseconds: 100));
    }
    expect(log(), containsAllInOrder(['elevated', 'ctl logs', 'ctl logs stopped']));
  });
}
