import 'package:flutter/material.dart';

import 'app_model.dart';
import 'backend/backend.dart';
import 'screens/logs_screen.dart';
import 'screens/people_screen.dart';
import 'screens/server_screen.dart';
import 'screens/settings_screen.dart';
import 'screens/setup_screen.dart';

/// The app's version (CI passes --dart-define=APP_VERSION=1.0.N).
const appVersion = String.fromEnvironment('APP_VERSION', defaultValue: 'dev');

void main(List<String> args) {
  final model = AppModel(Backend.forThisPlatform(), appVersion: appVersion)..startPolling();
  // The installers open the app on Setup after a first install: `frc190-training-app --setup`.
  runApp(TrainingApp(model: model, startOnSetup: args.contains('--setup')));
}

class TrainingApp extends StatelessWidget {
  const TrainingApp({super.key, required this.model, this.startOnSetup = false});

  final AppModel model;
  final bool startOnSetup;

  @override
  Widget build(BuildContext context) {
    const seed = Color(0xFF0B5CAD);
    return MaterialApp(
      title: 'FRC 190 Training Server',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(colorSchemeSeed: seed, brightness: Brightness.light),
      darkTheme: ThemeData(colorSchemeSeed: seed, brightness: Brightness.dark),
      home: HomePage(model: model, startOnSetup: startOnSetup),
    );
  }
}

class HomePage extends StatefulWidget {
  const HomePage({super.key, required this.model, this.startOnSetup = false});

  final AppModel model;
  final bool startOnSetup;

  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  late int _page = widget.startOnSetup ? 1 : 0;

  @override
  Widget build(BuildContext context) {
    final model = widget.model;
    return ListenableBuilder(
      listenable: model,
      builder: (context, _) {
        final pages = [
          ServerScreen(model: model, goToSetup: () => setState(() => _page = 1)),
          SetupScreen(model: model),
          SettingsScreen(model: model),
          PeopleScreen(model: model, visible: _page == 3),
          LogsScreen(model: model, visible: _page == 4),
        ];
        return Scaffold(
          body: Row(
            children: [
              NavigationRail(
                selectedIndex: _page,
                onDestinationSelected: (i) => setState(() => _page = i),
                labelType: NavigationRailLabelType.all,
                leading: Padding(padding: const EdgeInsets.only(top: 8, bottom: 16), child: Image.asset('assets/logo.png', width: 48, height: 48)),
                trailing: Expanded(
                  child: Align(
                    alignment: Alignment.bottomCenter,
                    child: Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: Text('v$appVersion', style: Theme.of(context).textTheme.labelSmall),
                    ),
                  ),
                ),
                destinations: [
                  const NavigationRailDestination(icon: Icon(Icons.dns_outlined), selectedIcon: Icon(Icons.dns), label: Text('Server')),
                  NavigationRailDestination(
                    icon: Badge(isLabelVisible: model.setupNeeded, child: const Icon(Icons.checklist_outlined)),
                    selectedIcon: const Icon(Icons.checklist),
                    label: const Text('Setup'),
                  ),
                  const NavigationRailDestination(icon: Icon(Icons.tune_outlined), selectedIcon: Icon(Icons.tune), label: Text('Settings')),
                  const NavigationRailDestination(icon: Icon(Icons.people_outline), selectedIcon: Icon(Icons.people), label: Text('People')),
                  const NavigationRailDestination(icon: Icon(Icons.article_outlined), selectedIcon: Icon(Icons.article), label: Text('Logs')),
                ],
              ),
              const VerticalDivider(width: 1),
              Expanded(
                child: Column(
                  children: [
                    ActivityBar(label: model.activity),
                    // Logs keeps its follower while you look at other pages.
                    Expanded(
                      child: IndexedStack(index: _page, children: pages),
                    ),
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

/// The bar at the top of every page while the app waits on something: what it's doing, and a
/// moving progress line. Nothing when idle.
class ActivityBar extends StatelessWidget {
  const ActivityBar({super.key, required this.label});
  final String? label;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return AnimatedSize(
      duration: const Duration(milliseconds: 150),
      child: label == null
          ? const SizedBox(width: double.infinity)
          : Material(
              color: cs.secondaryContainer,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const LinearProgressIndicator(),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                    child: Row(
                      children: [
                        SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: cs.onSecondaryContainer)),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Text(label!, style: TextStyle(color: cs.onSecondaryContainer)),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
    );
  }
}
