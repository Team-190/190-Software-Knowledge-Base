import 'dart:async';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:frc190_training/backend/windows_backend.dart';

/// The Windows log view tails the launcher's files; the logic is plain file reading, so it runs
/// on any OS.
void main() {
  late Directory dir;
  late File log;

  setUp(() {
    dir = Directory.systemTemp.createTempSync('frc190-logs');
    Directory('${dir.path}/logs').createSync();
    log = File('${dir.path}/logs/server.log');
  });
  tearDown(() => dir.deleteSync(recursive: true));

  Future<List<String>> next(StreamIterator<String> it, int n) async {
    final out = <String>[];
    for (var i = 0; i < n; i++) {
      expect(await it.moveNext().timeout(const Duration(seconds: 5)), true);
      out.add(it.current);
    }
    return out;
  }

  test('shows what is there, then new lines as they are written', () async {
    log.writeAsStringSync('old 1\r\nold 2\r\n');
    final f = await WindowsBackend(launcher: 'none', dataDir: dir.path).followLogs('Server');
    final it = StreamIterator(f.lines);
    expect(await next(it, 2), ['old 1', 'old 2']);
    log.writeAsStringSync('new 1\npart', mode: FileMode.append);
    expect(await next(it, 1), ['new 1']);
    log.writeAsStringSync('ial\n', mode: FileMode.append); // a line written in two pieces
    expect(await next(it, 1), ['partial']);
    await f.stop();
  });

  test('starts again from the top after the file is rotated', () async {
    log.writeAsStringSync('a long first line before rotating\n');
    final f = await WindowsBackend(launcher: 'none', dataDir: dir.path).followLogs('Server');
    final it = StreamIterator(f.lines);
    await next(it, 1);
    log.writeAsStringSync('fresh\n');
    expect(await next(it, 1), ['fresh']);
    await f.stop();
  });

  test('says when there is no log yet', () async {
    final f = await WindowsBackend(launcher: 'none', dataDir: dir.path).followLogs('Launcher');
    expect(await f.lines.first, contains('no launcher.log yet'));
    await f.stop();
  });
}
