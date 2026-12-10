import 'package:flutter/material.dart';

import '../app_model.dart';
import '../backend/backend.dart';
import '../backend/env_file.dart';
import 'common.dart';

/// The optional overrides (.env) as a form. Fields left empty use the default.
class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key, required this.model});
  final AppModel model;

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  EnvFile? _env;
  final _fields = <String, TextEditingController>{};
  final _formKey = GlobalKey<FormState>();
  bool _dirty = false;

  AppModel get m => widget.model;

  List<EnvSetting> get _settings => [
    for (final s in envSettings)
      if (!s.windowsOnly || m.backend.hasWslSettings) s,
  ];

  @override
  void dispose() {
    for (final c in _fields.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _load() async {
    String? text;
    final err = await m.run('Loading settings…', () async => text = await m.backend.readEnv());
    if (!mounted) return;
    if (text == null) {
      showResult(context, err);
      return;
    }
    final env = EnvFile.parse(text!);
    setState(() {
      _env = env;
      for (final s in _settings) {
        (_fields[s.key] ??= TextEditingController()..addListener(_markDirty)).text = env[s.key] ?? '';
      }
      _dirty = false;
    });
  }

  void _markDirty() {
    if (!_dirty && mounted) setState(() => _dirty = true);
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    final env = _env!;
    for (final s in _settings) {
      env.set(s.key, _fields[s.key]!.text);
    }
    final err = await m.run('Saving settings…', () => m.backend.writeEnv(env.toString()));
    if (!mounted) return;
    if (err != null) {
      showResult(context, err);
      return;
    }
    setState(() => _dirty = false);
    final restart =
        m.state != ServerState.stopped &&
        await showDialog<bool>(
              context: context,
              builder: (context) => AlertDialog(
                title: const Text('Restart to apply?'),
                content: const Text('The server uses the new settings after it restarts. Anyone building or simulating right now is interrupted.'),
                actions: [
                  TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Later')),
                  FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Restart now')),
                ],
              ),
            ) ==
            true;
    if (restart) {
      final rerr = await m.restart();
      if (mounted) showResult(context, rerr, success: 'Restarting with the new settings.');
    } else if (mounted) {
      showResult(context, null, success: 'Saved. They apply the next time the server starts.');
    }
  }

  @override
  Widget build(BuildContext context) {
    final busy = m.busy != null;
    final env = _env;
    return PageBody(
      title: 'Settings',
      subtitle: 'Optional: leave a field empty to use the default. Most teams never change these.',
      children: [
        if (env == null)
          Section(
            title: 'Server settings',
            leading: const Icon(Icons.lock_outline),
            children: [
              Text(m.backend.adminPrompt == null
                  ? 'Load the settings file to change it.'
                  : 'The settings file is only readable by administrators, so this needs ${m.backend.adminPrompt}.'),
              const SizedBox(height: 16),
              FilledButton.icon(onPressed: busy ? null : _load, icon: const Icon(Icons.lock_open), label: const Text('Edit settings')),
            ],
          )
        else
          Form(
            key: _formKey,
            child: Section(
              title: 'Server settings',
              children: [
                for (final s in _settings)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 16),
                    child: TextFormField(
                      controller: _fields[s.key],
                      decoration: InputDecoration(
                        labelText: s.label,
                        helperText: s.help,
                        helperMaxLines: 3,
                        hintText: env.example(s.key) ?? 'default',
                        border: const OutlineInputBorder(),
                        suffixText: s.key,
                        suffixStyle: Theme.of(context).textTheme.labelSmall,
                      ),
                      validator: (v) {
                        final t = (v ?? '').trim();
                        if (t.isEmpty) return null;
                        if (s.numeric && int.tryParse(t) == null) return 'A whole number';
                        if (s.key.endsWith('_ORIGIN') && !RegExp(r'^https?://[^/\s]+$').hasMatch(t)) return 'Like https://example.com (no path)';
                        if (t.contains('\n')) return 'One line';
                        return null;
                      },
                    ),
                  ),
                Row(
                  children: [
                    FilledButton.icon(onPressed: busy || !_dirty ? null : _save, icon: const Icon(Icons.save), label: const Text('Save')),
                    const SizedBox(width: 12),
                    TextButton(onPressed: busy ? null : _load, child: const Text('Reload')),
                    const Spacer(),
                    if (_dirty) Text('Not saved', style: TextStyle(color: Theme.of(context).colorScheme.primary)),
                  ],
                ),
              ],
            ),
          ),
      ],
    );
  }
}
