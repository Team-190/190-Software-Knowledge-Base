import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:frc190_training/app_model.dart';
import 'package:frc190_training/backend/backend.dart';

import 'fakes.dart';
import 'package:frc190_training/main.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

void main() {
  testWidgets('start, then turn off start at boot', (tester) async {
    final backend = FakeBackend();
    final up = MockClient(
      (req) async => http.Response(backend.state == ServerState.running ? '{"ok":true}' : 'down', backend.state == ServerState.running ? 200 : 502),
    );
    final model = AppModel(backend, client: up);
    await tester.pumpWidget(TrainingApp(model: model));
    await tester.runAsync(model.refresh);
    await tester.pump();
    expect(find.text('Stopped'), findsOneWidget);

    await tester.tap(find.text('Start'));
    await tester.runAsync(() async {
      await Future<void>.delayed(const Duration(milliseconds: 50));
      await model.refresh();
    });
    await tester.pump();
    expect(backend.calls, ['start']);
    expect(find.text('Running'), findsOneWidget);

    await tester.tap(find.byType(Switch));
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
    await tester.pump();
    expect(backend.calls, ['start', 'autostart false']);
  });

  testWidgets('settings: edit and save keeps the rest of the file', (tester) async {
    final backend = FakeBackend();
    final model = AppModel(backend, client: MockClient((_) async => http.Response('down', 502)));
    tester.view.physicalSize = const Size(1400, 2600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(TrainingApp(model: model));
    await tester.tap(find.text('Settings'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Edit settings'));
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
    await tester.pumpAndSettle();
    await tester.enterText(find.widgetWithText(TextFormField, 'Builds at once'), '6');
    await tester.pump();
    await tester.tap(find.text('Save'));
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
    await tester.pumpAndSettle();
    expect(backend.calls, contains('env MAX_CONCURRENT_BUILDS=6\n'));
  });

  testWidgets('update: offers a newer version, installs it, then closes the app', (tester) async {
    final backend = FakeBackend()..updateInfo = const UpdateInfo(current: '1.0.300', latest: '1.0.305', available: true);
    var quit = 0;
    final model = AppModel(backend, client: MockClient((_) async => http.Response('down', 502)), quit: () => quit++);
    tester.view.physicalSize = const Size(1400, 2600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(TrainingApp(model: model));
    await tester.runAsync(model.checkForUpdate);
    await tester.pump();
    expect(find.textContaining('Version 1.0.305 is available'), findsOneWidget);

    await tester.tap(find.text('Update to 1.0.305'));
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
    await tester.pump();
    expect(backend.calls, ['update-check', 'update']);
    expect(find.textContaining('Installing 1.0.305'), findsOneWidget);
    await tester.pump(const Duration(seconds: 5));
    expect(quit, 1);
  });

  testWidgets('update: with the server running, it installs it and the app stays open', (tester) async {
    final backend = FakeBackend()
      ..updateInfo = const UpdateInfo(current: '1.0.300', latest: '1.0.305', available: true)
      ..updateByServer = true;
    var quit = 0;
    final model = AppModel(backend, client: MockClient((_) async => http.Response('down', 502)), quit: () => quit++);
    tester.view.physicalSize = const Size(1400, 2600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(TrainingApp(model: model));
    await tester.runAsync(model.checkForUpdate);
    await tester.pump();

    await tester.tap(find.text('Update to 1.0.305'));
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
    await tester.pump();
    expect(find.textContaining('The server is installing 1.0.305'), findsOneWidget);
    await tester.pump(const Duration(seconds: 5));
    expect(quit, 0);
  });

  testWidgets('update: Linux says updates install automatically (no button)', (tester) async {
    final model = AppModel(FakeBackend(), client: MockClient((_) async => http.Response('down', 502)));
    tester.view.physicalSize = const Size(1400, 2600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(TrainingApp(model: model));
    expect(find.textContaining('Updates install automatically'), findsOneWidget);
    expect(find.text('Check for updates'), findsNothing);
  });

  test('start at boot: stays busy, showing the new value, until the status agrees', () async {
    // The startup task's status can lag the change: the first read after it still says on.
    final backend = _LaggingAutostart();
    final model = AppModel(backend, client: MockClient((_) async => http.Response('down', 502)));
    await model.refresh();
    expect(model.service!.autostart, true);
    final done = model.setAutostart(false);
    expect(model.pendingAutostart, false);
    expect(model.activity, 'Turning off start at boot…');
    expect(await done, isNull);
    expect(model.service!.autostart, false);
    expect(model.busy, isNull);
    expect(model.pendingAutostart, isNull);
    expect(backend.calls, ['autostart false']); // one change, not two
    model.dispose();
  });

  test('restarts itself once an automatic update replaced it', () async {
    final backend = FakeBackend();
    var relaunched = 0;
    final model = AppModel(
      backend,
      client: MockClient((_) async => http.Response('down', 502)),
      appVersion: '1.0.400',
      relaunch: () => relaunched++,
    );
    backend.installedOnDisk = '1.0.400';
    await model.refresh();
    expect(relaunched, 0);
    backend.installedOnDisk = '1.0.401';
    await model.refresh();
    await model.refresh();
    expect(relaunched, 1, reason: 'once, not on every poll');

    // A development build never restarts itself.
    final dev = AppModel(backend, client: MockClient((_) async => http.Response('down', 502)), relaunch: () => relaunched++);
    await dev.refresh();
    expect(relaunched, 1);
  });
}

class _LaggingAutostart extends FakeBackend {
  int staleReads = 0;
  @override
  Future<void> setAutostart(bool on) async {
    calls.add('autostart $on');
    staleReads = 1;
    autostart = on;
  }

  @override
  Future<ServiceStatus> status() async {
    if (staleReads > 0) {
      staleReads--;
      return ServiceStatus(state: state, autostart: !autostart);
    }
    return super.status();
  }
}
