import 'dart:io';

import 'package:file_selector/file_selector.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../app_model.dart';
import '../backend/server_api.dart';
import 'common.dart';

/// The setup page's steps: connect GitHub, save the tunnel token, and copy a finished setup to or
/// from another computer.
class SetupScreen extends StatefulWidget {
  const SetupScreen({super.key, required this.model});
  final AppModel model;

  @override
  State<SetupScreen> createState() => _SetupScreenState();
}

class _SetupScreenState extends State<SetupScreen> {
  final _token = TextEditingController();
  bool _tokenHidden = true;

  @override
  void dispose() {
    _token.dispose();
    super.dispose();
  }

  AppModel get m => widget.model;

  Future<void> _act(Future<String?> action, {String? success}) async {
    final err = await action;
    if (mounted) showResult(context, err, success: success);
  }

  @override
  Widget build(BuildContext context) {
    final setup = m.setup;
    return PageBody(
      title: 'Setup',
      subtitle: 'Connect the server to GitHub and to the internet. Do this once per computer, or copy a finished setup from another one.',
      children: setup == null ? _locked(context) : _steps(context, setup, m.setupStatus),
    );
  }

  List<Widget> _locked(BuildContext context) => [
    if (m.health.up && !m.setupNeeded) const StatusLine('This server is set up. Unlock to see the details or change them.', kind: StatusKind.ok),
    Section(
      title: 'Unlock setup',
      leading: const Icon(Icons.lock_outline),
      children: [
        Text(
          'Setup changes the GitHub App and the tunnel${m.backend.adminPrompt == null ? '' : ', so it needs ${m.backend.adminPrompt}'}. '
          'If the server isn\'t running, this starts it and waits (the first start downloads it: a few minutes).',
        ),
        const SizedBox(height: 16),
        FilledButton.icon(onPressed: m.busy != null ? null : () => _act(m.unlockSetup()), icon: const Icon(Icons.lock_open), label: const Text('Unlock setup')),
      ],
    ),
  ];

  List<Widget> _steps(BuildContext context, SetupClient setup, SetupStatus? s) {
    if (s == null) {
      return [
        StatusLine(m.setupError ?? 'Loading…', kind: m.setupError != null ? StatusKind.warn : StatusKind.info),
        if (!m.health.up) const StatusLine('The server isn\'t answering. Start it on the Server page.', kind: StatusKind.warn),
      ];
    }
    final busy = m.busy != null;
    return [
      if (m.setupError != null) StatusLine(m.setupError!, kind: StatusKind.warn),
      if (s.done) const StatusLine('All set up. Students can sign in on the training site.', kind: StatusKind.ok),
      // ---- 1. GitHub
      Section(
        title: '1. GitHub',
        leading: _stepIcon(s.githubDone),
        children: [
          if (s.githubSlug == null) ...[
            Text(
              'Creates a GitHub App for the ${s.org} organization: the server uses it to sign students in and make their repos. '
              'Your browser opens GitHub; sign in as an owner of ${s.org}, create the App, then install it on ${s.org}.',
            ),
            const SizedBox(height: 12),
            FilledButton.icon(
              onPressed: () => launchUrl(setup.browserUrl(github: true)),
              icon: const Icon(Icons.open_in_new),
              label: const Text('Connect GitHub'),
            ),
          ] else ...[
            StatusLine('GitHub App: ${s.githubSlug}', kind: StatusKind.ok),
            if (s.githubInstalled == true) StatusLine('Installed on ${s.org}', kind: StatusKind.ok),
            if (s.githubInstalled == false) ...[
              StatusLine('Not installed on ${s.org} yet.', kind: StatusKind.warn),
              const SizedBox(height: 8),
              FilledButton.icon(
                onPressed: () => launchUrl(Uri.parse('https://github.com/apps/${Uri.encodeComponent(s.githubSlug!)}/installations/new')),
                icon: const Icon(Icons.open_in_new),
                label: Text('Install it on ${s.org}'),
              ),
            ],
            if (s.githubError != null) StatusLine('Couldn\'t check with GitHub: ${s.githubError}', kind: StatusKind.warn),
          ],
        ],
      ),
      // ---- 2. Tunnel
      Section(
        title: '2. Cloudflare Tunnel',
        leading: _stepIcon(s.tunnelDone),
        children: [
          const Text(
            'Lets students reach this server from the internet. In Cloudflare: Networking → Tunnels → the tunnel → copy its token '
            '(or the whole "cloudflared service install …" command) and paste it here.',
          ),
          const SizedBox(height: 8),
          if (s.tunnelSaved)
            switch (s.tunnelReach) {
              'this' => StatusLine('${s.apiOrigin} reaches this server.', kind: StatusKind.ok),
              'other' => StatusLine('${s.apiOrigin} reaches a different server. Is the same tunnel running on another computer?', kind: StatusKind.warn),
              _ => StatusLine(
                'Token saved, but ${s.apiOrigin} doesn\'t answer yet. It can take a minute; check the tunnel\'s routes in Cloudflare if it stays this way.',
                kind: StatusKind.warn,
              ),
            },
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _token,
                  obscureText: _tokenHidden,
                  decoration: InputDecoration(
                    labelText: s.tunnelSaved ? 'Replace the tunnel token' : 'Tunnel token',
                    border: const OutlineInputBorder(),
                    suffixIcon: IconButton(
                      tooltip: _tokenHidden ? 'Show' : 'Hide',
                      icon: Icon(_tokenHidden ? Icons.visibility : Icons.visibility_off),
                      onPressed: () => setState(() => _tokenHidden = !_tokenHidden),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              FilledButton(
                onPressed: busy
                    ? null
                    : () async {
                        final err = await m.run('Saving the tunnel token…', () => setup.saveTunnelToken(_token.text));
                        if (err == null) _token.clear();
                        if (context.mounted) showResult(context, err, success: 'Saved. The tunnel restarts with it.');
                      },
                child: const Text('Save'),
              ),
            ],
          ),
        ],
      ),
      // ---- 3. Copy
      Section(
        title: 'Copy this setup to another computer',
        leading: const Icon(Icons.swap_horiz),
        children: [
          const Text(
            'Export saves the GitHub App and the tunnel token to a file, locked with a passphrase. Import it on the other computer '
            '(for example the pit computer) instead of doing steps 1 and 2 again. Only one computer should run the tunnel at a time.',
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 12,
            children: [
              OutlinedButton.icon(
                onPressed: busy || s.githubSlug == null ? null : () => _export(context, setup),
                icon: const Icon(Icons.upload_file),
                label: const Text('Export…'),
              ),
              OutlinedButton.icon(onPressed: busy ? null : () => _import(context, setup), icon: const Icon(Icons.download), label: const Text('Import…')),
            ],
          ),
        ],
      ),
      if (s.githubDone)
        Section(
          title: 'Load test',
          leading: const Icon(Icons.speed),
          children: [
            const Text(
              'Acts like several students at once and suggests MAX_CONCURRENT_BUILDS, and whether the Memory limit in Settings is enough. '
              'Run it when no students are on. It opens in your browser.',
            ),
            const SizedBox(height: 12),
            OutlinedButton.icon(
              onPressed: () => launchUrl(setup.browserUrl(section: 'load-test')),
              icon: const Icon(Icons.open_in_browser),
              label: const Text('Open the load test'),
            ),
          ],
        ),
      TextButton.icon(
        onPressed: () => launchUrl(setup.browserUrl()),
        icon: const Icon(Icons.open_in_browser),
        label: const Text('Open the setup page in a browser'),
      ),
    ];
  }

  Widget _stepIcon(bool done) =>
      done ? Icon(Icons.check_circle, color: Colors.green.shade600) : Icon(Icons.radio_button_unchecked, color: Theme.of(context).colorScheme.outline);

  Future<void> _export(BuildContext context, SetupClient setup) async {
    final pass = await _askPassphrase(context, confirm: true);
    if (pass == null || !context.mounted) return;
    final loc = await getSaveLocation(
      suggestedName: 'frc190-training-setup.json',
      acceptedTypeGroups: const [
        XTypeGroup(label: 'Setup file', extensions: ['json']),
      ],
    );
    if (loc == null) return;
    final err = await m.run('Exporting…', () async {
      final file = await setup.exportSetup(pass);
      await File(loc.path).writeAsString(file);
    });
    if (context.mounted) showResult(context, err, success: 'Saved to ${loc.path}. Keep it private: with the passphrase it unlocks this setup.');
  }

  Future<void> _import(BuildContext context, SetupClient setup) async {
    final f = await openFile(
      acceptedTypeGroups: const [
        XTypeGroup(label: 'Setup file', extensions: ['json']),
      ],
    );
    if (f == null || !context.mounted) return;
    final pass = await _askPassphrase(context, confirm: false);
    if (pass == null) return;
    final err = await m.run('Importing…', () async => setup.importSetup(await f.readAsString(), pass));
    if (context.mounted) showResult(context, err, success: 'Imported. The server restarts with it.');
  }

  Future<String?> _askPassphrase(BuildContext context, {required bool confirm}) {
    final a = TextEditingController();
    final b = TextEditingController();
    final formKey = GlobalKey<FormState>();
    return showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(confirm ? 'Choose a passphrase' : 'Passphrase'),
        content: SizedBox(
          width: 400,
          child: Form(
            key: formKey,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (confirm) const Text('You\'ll need it to import the file. At least 8 characters.'),
                TextFormField(
                  controller: a,
                  obscureText: true,
                  autofocus: true,
                  decoration: const InputDecoration(labelText: 'Passphrase'),
                  validator: (v) => (v ?? '').length < 8 ? 'At least 8 characters' : null,
                ),
                if (confirm)
                  TextFormField(
                    controller: b,
                    obscureText: true,
                    decoration: const InputDecoration(labelText: 'Again'),
                    validator: (v) => v != a.text ? 'Doesn\'t match' : null,
                  ),
              ],
            ),
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
          FilledButton(
            onPressed: () {
              if (formKey.currentState!.validate()) Navigator.pop(context, a.text);
            },
            child: const Text('OK'),
          ),
        ],
      ),
    );
  }
}
