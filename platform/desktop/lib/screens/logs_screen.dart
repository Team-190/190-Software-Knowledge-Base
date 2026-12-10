import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../app_model.dart';
import '../backend/backend.dart';
import 'common.dart';

/// The server's output, live.
class LogsScreen extends StatefulWidget {
  const LogsScreen({super.key, required this.model, required this.visible});
  final AppModel model;

  /// The logs start following the first time the page is shown (on Linux that may ask for a
  /// password, so not at app start).
  final bool visible;

  @override
  State<LogsScreen> createState() => _LogsScreenState();
}

class _LogsScreenState extends State<LogsScreen> {
  static const _maxLines = 5000;
  final _lines = <String>[];
  final _scroll = ScrollController();
  LogFollower? _follower;
  StreamSubscription<String>? _sub;
  late String _source = widget.model.backend.logSources.first;
  bool _paused = false;
  bool _following = false;
  bool _started = false;
  String? _error;

  @override
  void didUpdateWidget(LogsScreen old) {
    super.didUpdateWidget(old);
    if (widget.visible && !_started) {
      _started = true;
      WidgetsBinding.instance.addPostFrameCallback((_) => _follow());
    }
  }

  @override
  void initState() {
    super.initState();
    if (widget.visible) {
      _started = true;
      WidgetsBinding.instance.addPostFrameCallback((_) => _follow());
    }
  }

  Future<void> _follow() async {
    await _stopFollowing();
    setState(() {
      _lines.clear();
      _error = null;
    });
    try {
      final f = await widget.model.backend.followLogs(_source);
      if (!mounted) {
        await f.stop();
        return;
      }
      _follower = f;
      setState(() => _following = true);
      _sub = f.lines.listen(
        (line) {
          if (_paused || !mounted) return;
          final atBottom = !_scroll.hasClients || _scroll.position.pixels >= _scroll.position.maxScrollExtent - 40;
          setState(() {
            _lines.add(line);
            if (_lines.length > _maxLines) _lines.removeRange(0, _lines.length - _maxLines);
          });
          if (atBottom) {
            WidgetsBinding.instance.addPostFrameCallback((_) {
              if (_scroll.hasClients) _scroll.jumpTo(_scroll.position.maxScrollExtent);
            });
          }
        },
        onError: (Object e) {
          if (mounted) setState(() => _error = e is BackendException && e.cancelled ? 'Cancelled.' : e.toString());
        },
        onDone: () {
          if (mounted) setState(() => _following = false);
        },
      );
    } catch (e) {
      if (mounted) setState(() => _error = e is BackendException && e.cancelled ? 'Cancelled.' : e.toString());
    }
  }

  Future<void> _stopFollowing() async {
    await _sub?.cancel();
    _sub = null;
    await _follower?.stop();
    _follower = null;
    _following = false;
  }

  @override
  void dispose() {
    _stopFollowing();
    _scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final sources = widget.model.backend.logSources;
    return Padding(
      padding: const EdgeInsets.fromLTRB(24, 20, 24, 24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Text('Logs', style: Theme.of(context).textTheme.headlineSmall),
              const SizedBox(width: 24),
              if (sources.length > 1)
                DropdownButton<String>(
                  value: _source,
                  items: [for (final s in sources) DropdownMenuItem(value: s, child: Text(s))],
                  onChanged: (s) {
                    if (s == null) return;
                    setState(() => _source = s);
                    _follow();
                  },
                ),
              const SizedBox(width: 16),
              Expanded(
                child: Wrap(
                  alignment: WrapAlignment.end,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 4,
                  runSpacing: 4,
                  children: [
                    if (!_following)
                      FilledButton.tonalIcon(onPressed: _follow, icon: const Icon(Icons.play_arrow), label: const Text('Follow'))
                    else
                      IconButton(
                        tooltip: _paused ? 'Resume' : 'Pause',
                        icon: Icon(_paused ? Icons.play_arrow : Icons.pause),
                        onPressed: () => setState(() => _paused = !_paused),
                      ),
                    IconButton(
                      tooltip: 'Copy all',
                      icon: const Icon(Icons.copy),
                      onPressed: () => Clipboard.setData(ClipboardData(text: _lines.join('\n'))),
                    ),
                    IconButton(tooltip: 'Clear', icon: const Icon(Icons.clear_all), onPressed: () => setState(_lines.clear)),
                    OutlinedButton.icon(
                      onPressed: () async {
                        final err = await widget.model.openLogFolder();
                        if (context.mounted) showResult(context, err);
                      },
                      icon: const Icon(Icons.folder_open),
                      label: const Text('Open log folder'),
                    ),
                  ],
                ),
              ),
            ],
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
              padding: const EdgeInsets.all(12),
              child: SelectionArea(
                child: ListView.builder(
                  controller: _scroll,
                  itemCount: _lines.length,
                  itemBuilder: (context, i) => Text(
                    _lines[i],
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontFamilyFallback: ['Consolas', 'DejaVu Sans Mono', 'Liberation Mono', 'Courier New'],
                      fontSize: 12.5,
                      height: 1.35,
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
