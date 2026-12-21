import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:frc190_training/app_model.dart';
import 'package:frc190_training/backend/backend.dart';
import 'package:frc190_training/main.dart';
import 'package:http/http.dart' as http;

import 'fakes.dart';

void main() {
  Future<void> settle(WidgetTester tester) async {
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 100)));
    await tester.pumpAndSettle();
  }

  void bigWindow(WidgetTester tester) {
    tester.view.physicalSize = const Size(1400, 2600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
  }

  testWidgets('Setup: unlock, see the steps, save a tunnel token', (tester) async {
    bigWindow(tester);
    final seen = <http.Request>[];
    final model = AppModel(FakeBackend(), client: fakeServer(seen: seen));
    await tester.pumpWidget(TrainingApp(model: model, startOnSetup: true));
    expect(find.text('Unlock setup'), findsWidgets);

    await tester.tap(find.widgetWithText(FilledButton, 'Unlock setup'));
    await settle(tester);
    expect(find.text('GitHub App: frc-190-training'), findsOneWidget);
    expect(find.text('Installed on Team-190'), findsOneWidget);
    expect(find.text('https://api.frc190code.com reaches this server.'), findsOneWidget);
    expect(find.widgetWithText(OutlinedButton, 'Open the load test'), findsOneWidget);

    await tester.enterText(find.byType(TextField), 'eyJ-token');
    await tester.tap(find.widgetWithText(FilledButton, 'Save'));
    await settle(tester);
    final post = seen.lastWhere((r) => r.url.path == '/setup/tunnel');
    expect(jsonDecode(post.body), {'token': 'eyJ-token'});
    expect(post.headers['origin'], 'http://localhost:8787');
    expect(find.textContaining('Saved.'), findsOneWidget);
  });

  testWidgets('Setup: a bad token shows the server\'s message', (tester) async {
    bigWindow(tester);
    final model = AppModel(FakeBackend(), client: fakeServer(seen: []));
    await tester.pumpWidget(TrainingApp(model: model, startOnSetup: true));
    await tester.tap(find.widgetWithText(FilledButton, 'Unlock setup'));
    await settle(tester);
    await tester.enterText(find.byType(TextField), 'bad');
    await tester.tap(find.widgetWithText(FilledButton, 'Save'));
    await settle(tester);
    expect(find.text("That isn't a tunnel token."), findsOneWidget);
  });

  testWidgets('People: unlock, see who is on, sign someone out', (tester) async {
    bigWindow(tester);
    final seen = <http.Request>[];
    final model = AppModel(FakeBackend(), client: fakeServer(seen: seen, people: ['alice', 'bob']));
    await tester.pumpWidget(TrainingApp(model: model));
    await tester.tap(find.text('People'));
    await settle(tester);
    await tester.tap(find.widgetWithText(FilledButton, 'Unlock'));
    await settle(tester);
    expect(find.text('2 people on'), findsOneWidget);
    expect(find.text('alice'), findsNWidgets(2)); // on now, and under Student logs

    await tester.tap(find.widgetWithText(OutlinedButton, 'Sign out').first);
    await tester.pumpAndSettle();
    expect(find.text('Sign out alice?'), findsOneWidget);
    await tester.tap(find.widgetWithText(FilledButton, 'Sign out'));
    await settle(tester);
    expect(jsonDecode(seen.lastWhere((r) => r.url.path == '/setup/people/kick').body), {'login': 'alice'});
    expect(find.textContaining('Signed out alice. Saved their work in xrp.'), findsOneWidget);
    expect(find.text('1 person on'), findsOneWidget);
    expect(find.text('alice'), findsNothing);
  });

  testWidgets("People: each person's own log, also for people who aren't on", (tester) async {
    bigWindow(tester);
    final seen = <http.Request>[];
    final model = AppModel(FakeBackend(), client: fakeServer(seen: seen, people: ['alice']));
    await tester.pumpWidget(TrainingApp(model: model));
    await tester.tap(find.text('People'));
    await settle(tester);
    await tester.tap(find.widgetWithText(FilledButton, 'Unlock'));
    await settle(tester);
    expect(find.text('Student logs'), findsOneWidget);
    expect(find.text('carol'), findsOneWidget);
    expect(find.text('on now'), findsOneWidget);

    await tester.tap(find.widgetWithText(TextButton, 'Log').last); // carol's
    await settle(tester);
    expect(seen.any((r) => r.url.path == '/setup/students/carol/log'), isTrue);
    expect(find.text('carol: log'), findsOneWidget);
    expect(find.textContaining('build failed (4 s): 1 error', findRichText: true), findsOneWidget);
    expect(find.text('src/main/java/first/robot/Robot.java:12: cannot find symbol'), findsOneWidget);

    await tester.enterText(find.widgetWithText(TextField, 'Filter'), 'opened');
    await tester.pump();
    expect(find.textContaining('opened the project', findRichText: true), findsOneWidget);
    expect(find.textContaining('build OK', findRichText: true), findsNothing);

    await tester.tap(find.byTooltip('Close'));
    await settle(tester);
    expect(find.text('carol: log'), findsNothing);
  });

  testWidgets('Logs: starts following only when opened, and shows lines', (tester) async {
    final backend = FakeBackend();
    final model = AppModel(backend, client: fakeServer(seen: []));
    await tester.pumpWidget(TrainingApp(model: model));
    await settle(tester);
    expect(backend.calls, isNot(contains('logs Server'))); // no password prompt at start-up

    await tester.tap(find.text('Logs'));
    await settle(tester);
    expect(backend.calls, contains('logs Server'));
    backend.logLines.add('server listening on :8787');
    await settle(tester);
    expect(find.text('server listening on :8787'), findsOneWidget);
  });

  testWidgets('Logs: Open log folder opens it', (tester) async {
    bigWindow(tester);
    final backend = FakeBackend();
    final model = AppModel(backend, client: fakeServer(seen: []));
    await tester.pumpWidget(TrainingApp(model: model));
    await tester.tap(find.text('Logs'));
    await settle(tester);
    await tester.tap(find.text('Open log folder'));
    await settle(tester);
    expect(backend.calls, contains('open logs'));
  });

  testWidgets('Server: setup needed shows a way to Setup', (tester) async {
    bigWindow(tester);
    final backend = FakeBackend()..state = ServerState.running;
    final model = AppModel(backend, client: fakeServer(seen: []));
    await tester.pumpWidget(TrainingApp(model: model));
    await tester.runAsync(model.refresh);
    await tester.pumpAndSettle();
    expect(find.text('Running, not set up yet'), findsOneWidget);
    await tester.tap(find.text('Go to Setup'));
    await tester.pumpAndSettle();
    expect(find.widgetWithText(FilledButton, 'Unlock setup'), findsOneWidget);
  });
}
