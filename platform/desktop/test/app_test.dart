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
}
