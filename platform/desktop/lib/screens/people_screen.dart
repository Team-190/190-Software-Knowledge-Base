import 'dart:async';

import 'package:flutter/material.dart';

import '../app_model.dart';
import '../backend/server_api.dart';
import 'common.dart';

/// Who is signed in to the IDE right now, with a button to sign someone out. Every sign-in,
/// sign-out and kick is also in the server's log (Logs page), on lines starting "session:".
class PeopleScreen extends StatefulWidget {
  const PeopleScreen({super.key, required this.model, required this.visible, this.pollEvery = const Duration(seconds: 5)});
  final AppModel model;

  /// Polls only while the page is shown.
  final bool visible;
  final Duration pollEvery;

  @override
  State<PeopleScreen> createState() => _PeopleScreenState();
}

class _PeopleScreenState extends State<PeopleScreen> {
  List<Person>? _people;
  String? _error;
  Timer? _timer;
  bool _loading = false;
  final _kicking = <String>{};

  AppModel get m => widget.model;

  @override
  void initState() {
    super.initState();
    _sync();
  }

  @override
  void didUpdateWidget(PeopleScreen old) {
    super.didUpdateWidget(old);
    _sync();
  }

  /// Starts or stops polling to match whether the page is shown and setup is unlocked.
  void _sync() {
    final want = widget.visible && m.setup != null;
    if (want && _timer == null) {
      _timer = Timer.periodic(widget.pollEvery, (_) => _load());
      WidgetsBinding.instance.addPostFrameCallback((_) => _load());
    } else if (!want && _timer != null) {
      _timer!.cancel();
      _timer = null;
    }
  }

  Future<void> _load() async {
    final setup = m.setup;
    if (setup == null || _loading || !mounted) return;
    _loading = true;
    try {
      final people = await setup.people();
      if (mounted) setState(() => (_people = people, _error = null));
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      _loading = false;
    }
  }

  Future<void> _kick(Person p) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text('Sign out ${p.login}?'),
        content: Text(
          '${p.name.isNotEmpty && p.name != p.login ? '${p.name} (${p.login})' : p.login} is signed out right away. '
          'Their work is saved and pushed to GitHub first, and their simulations stop. '
          'They can sign in again with GitHub.',
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Sign out')),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    setState(() => _kicking.add(p.login));
    String? error;
    String? success;
    try {
      final r = await m.setup!.kick(p.login);
      success = r.saved.isEmpty ? 'Signed out ${p.login}.' : 'Signed out ${p.login}. Saved their work in ${r.saved.join(', ')}.';
    } catch (e) {
      error = 'Couldn\'t sign out ${p.login}: $e';
    }
    if (!mounted) return;
    setState(() => _kicking.remove(p.login));
    showResult(context, error, success: success);
    await _load();
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return PageBody(
      title: 'People',
      subtitle: 'Who is using the training IDE right now. Sign-ins, sign-outs and kicks are also in the log (Logs page, lines starting "session:").',
      children: m.setup == null ? _locked() : _list(context),
    );
  }

  List<Widget> _locked() => [
    if (!m.health.up) const StatusLine('The server isn\'t running. Start it on the Server page.', kind: StatusKind.warn),
    Section(
      title: 'Unlock',
      leading: const Icon(Icons.lock_outline),
      children: [
        Text(m.backend.adminPrompt == null
            ? 'Unlock to see who is on and sign people out (the same unlock as Setup).'
            : 'Seeing who is on and signing people out needs ${m.backend.adminPrompt} (the same unlock as Setup).'),
        const SizedBox(height: 16),
        FilledButton.icon(
          onPressed: m.busy != null
              ? null
              : () async {
                  final err = await m.unlockSetup();
                  if (mounted) showResult(context, err);
                  _sync();
                },
          icon: const Icon(Icons.lock_open),
          label: const Text('Unlock'),
        ),
      ],
    ),
  ];

  List<Widget> _list(BuildContext context) {
    final people = _people;
    return [
      if (_error != null) StatusLine(_error!, kind: StatusKind.warn),
      if (people == null && _error == null) const StatusLine('Loading…'),
      if (people != null && people.isEmpty) const StatusLine('Nobody is on right now.', kind: StatusKind.ok),
      if (people != null && people.isNotEmpty)
        Section(
          title: people.length == 1 ? '1 person on' : '${people.length} people on',
          leading: const Icon(Icons.people_outline),
          trailing: IconButton(tooltip: 'Refresh', icon: const Icon(Icons.refresh), onPressed: _load),
          children: [
            for (final p in people) ...[if (p != people.first) const Divider(height: 1), _row(context, p)],
          ],
        ),
    ];
  }

  Widget _row(BuildContext context, Person p) {
    final t = Theme.of(context).textTheme;
    final cs = Theme.of(context).colorScheme;
    final details = [
      p.active ? 'Active' : 'Idle since ${_time(p.lastSeen)}',
      'on since ${_time(p.since)}',
      if (p.projects.isNotEmpty) p.projects.join(', '),
      if (p.ip != null) p.ip!,
    ].join(' · ');
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          Icon(Icons.circle, size: 12, color: p.active ? Colors.green.shade600 : cs.outline),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Flexible(child: Text(p.name.isNotEmpty && p.name != p.login ? '${p.name} (${p.login})' : p.login, style: t.titleSmall)),
                    if (p.mentor) ...[
                      const SizedBox(width: 8),
                      Text('mentor', style: t.labelSmall?.copyWith(color: cs.primary)),
                    ],
                  ],
                ),
                Text(details, style: t.bodySmall?.copyWith(color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          const SizedBox(width: 12),
          OutlinedButton.icon(
            onPressed: _kicking.contains(p.login) ? null : () => _kick(p),
            icon: const Icon(Icons.logout),
            label: Text(_kicking.contains(p.login) ? 'Signing out…' : 'Sign out'),
          ),
        ],
      ),
    );
  }

  static String _time(DateTime d) => '${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';
}
