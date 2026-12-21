import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../backend/server_api.dart';

/// One person's own log (platform/server/src/student-log.ts): their sign-ins, the projects they
/// opened, saves, builds and their errors, lesson checks, simulations and crashes, and their
/// sandbox starting and stopping. Refreshes while open.
Future<void> showStudentLog(BuildContext context, SetupClient setup, String login, {Duration pollEvery = const Duration(seconds: 5)}) => showDialog<void>(
  context: context,
  builder: (context) => StudentLogDialog(setup: setup, login: login, pollEvery: pollEvery),
);

class StudentLogDialog extends StatefulWidget {
  const StudentLogDialog({super.key, required this.setup, required this.login, this.pollEvery = const Duration(seconds: 5)});
  final SetupClient setup;
  final String login;
  final Duration pollEvery;

  @override
  State<StudentLogDialog> createState() => _StudentLogDialogState();
}

class _StudentLogDialogState extends State<StudentLogDialog> {
  List<StudentLogEntry>? _entries;
  String? _error;
  String _filter = '';
  bool _loading = false;
  Timer? _timer;
  final _scroll = ScrollController();

  @override
  void initState() {
    super.initState();
    _load(scrollToEnd: true);
    _timer = Timer.periodic(widget.pollEvery, (_) => _load());
  }

  @override
  void dispose() {
    _timer?.cancel();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _load({bool scrollToEnd = false}) async {
    if (_loading) return;
    _loading = true;
    try {
      final entries = await widget.setup.studentLog(widget.login);
      if (!mounted) return;
      final atEnd = scrollToEnd || !_scroll.hasClients || _scroll.position.pixels >= _scroll.position.maxScrollExtent - 40;
      final grew = entries.length != (_entries?.length ?? -1);
      setState(() => (_entries = entries, _error = null));
      if (atEnd && grew) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (_scroll.hasClients) _scroll.jumpTo(_scroll.position.maxScrollExtent);
        });
      }
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      _loading = false;
    }
  }

  List<StudentLogEntry> get _shown {
    final all = _entries ?? const [];
    final f = _filter.trim().toLowerCase();
    if (f.isEmpty) return all;
    return [
      for (final e in all)
        if ('${e.project ?? ''} ${e.text} ${e.details.join(' ')}'.toLowerCase().contains(f)) e,
    ];
  }

  String _asText(List<StudentLogEntry> entries) => [
    for (final e in entries) ...[
      '${e.time == null ? '' : '${_date(e.time!)} ${_time(e.time!)} '}${e.project == null ? '' : '[${e.project}] '}${e.text}',
      for (final d in e.details) '    $d',
    ],
  ].join('\n');

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final t = Theme.of(context).textTheme;
    final shown = _shown;
    final size = MediaQuery.sizeOf(context);
    return Dialog(
      insetPadding: const EdgeInsets.all(24),
      child: SizedBox(
        width: size.width < 1000 ? size.width : 1000,
        height: size.height,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 20, 16, 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(child: Text('${widget.login}: log', style: t.headlineSmall)),
                  SizedBox(
                    width: 220,
                    child: TextField(
                      decoration: const InputDecoration(isDense: true, prefixIcon: Icon(Icons.search), hintText: 'Filter'),
                      onChanged: (v) => setState(() => _filter = v),
                    ),
                  ),
                  const SizedBox(width: 8),
                  IconButton(tooltip: 'Refresh', icon: const Icon(Icons.refresh), onPressed: () => _load()),
                  IconButton(
                    tooltip: 'Copy',
                    icon: const Icon(Icons.copy),
                    onPressed: () => Clipboard.setData(ClipboardData(text: _asText(shown))),
                  ),
                  IconButton(tooltip: 'Close', icon: const Icon(Icons.close), onPressed: () => Navigator.pop(context)),
                ],
              ),
              const SizedBox(height: 4),
              Text(
                'What they did on the server: sign-ins, projects opened, saves, builds and their errors, lesson checks, '
                'simulations, and their sandbox. Newest at the bottom.',
                style: t.bodySmall?.copyWith(color: cs.onSurfaceVariant),
              ),
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: Text(_error!, style: TextStyle(color: cs.error)),
                ),
              const SizedBox(height: 12),
              Expanded(
                child: Container(
                  decoration: BoxDecoration(color: cs.surfaceContainerHighest, borderRadius: BorderRadius.circular(8)),
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  child: _entries == null
                      ? Center(child: Text(_error == null ? 'Loading…' : ''))
                      : shown.isEmpty
                      ? Center(child: Text(_entries!.isEmpty ? 'Nothing in their log yet.' : 'Nothing matches the filter.'))
                      : SelectionArea(
                          child: ListView.builder(
                            controller: _scroll,
                            itemCount: shown.length,
                            itemBuilder: (context, i) => _entry(context, shown[i], i == 0 ? null : shown[i - 1]),
                          ),
                        ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  static const _mono = TextStyle(
    fontFamily: 'monospace',
    fontFamilyFallback: ['Consolas', 'DejaVu Sans Mono', 'Liberation Mono', 'Courier New'],
    fontSize: 12.5,
    height: 1.35,
  );

  Widget _entry(BuildContext context, StudentLogEntry e, StudentLogEntry? before) {
    final cs = Theme.of(context).colorScheme;
    final newDay = e.time != null && (before?.time == null || _date(before!.time!) != _date(e.time!));
    final color = switch (e.tone) {
      StudentLogTone.bad => cs.error,
      StudentLogTone.good => Colors.green.shade700,
      StudentLogTone.plain => null,
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (newDay)
          Padding(
            padding: const EdgeInsets.only(top: 10, bottom: 4),
            child: Text(_day(e.time!), style: Theme.of(context).textTheme.labelLarge?.copyWith(color: cs.primary)),
          ),
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 1),
          child: Text.rich(
            TextSpan(
              style: _mono,
              children: [
                TextSpan(
                  text: e.time == null ? '' : '${_time(e.time!)}  ',
                  style: TextStyle(color: cs.onSurfaceVariant),
                ),
                if (e.project != null)
                  TextSpan(
                    text: '${e.project}  ',
                    style: TextStyle(color: cs.primary),
                  ),
                TextSpan(
                  text: e.text,
                  style: TextStyle(color: color),
                ),
              ],
            ),
          ),
        ),
        for (final d in e.details)
          Padding(
            padding: const EdgeInsets.only(left: 80),
            child: Text(d, style: _mono.copyWith(color: cs.onSurfaceVariant)),
          ),
      ],
    );
  }

  static String _two(int n) => n.toString().padLeft(2, '0');
  static String _time(DateTime d) => '${_two(d.hour)}:${_two(d.minute)}:${_two(d.second)}';
  static String _date(DateTime d) => '${d.year}-${_two(d.month)}-${_two(d.day)}';
  static const _weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  static const _months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  static String _day(DateTime d) => '${_weekdays[d.weekday - 1]}, ${_months[d.month - 1]} ${d.day}, ${d.year}';
}
