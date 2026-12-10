import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';

import '../app_model.dart';
import '../backend/backend.dart';
import 'common.dart';

/// Is it running, start/stop, start at boot, and where to reach it.
class ServerScreen extends StatefulWidget {
  const ServerScreen({super.key, required this.model, required this.goToSetup});

  final AppModel model;
  final VoidCallback goToSetup;

  @override
  State<ServerScreen> createState() => _ServerScreenState();
}

class _ServerScreenState extends State<ServerScreen> {
  List<String> _lanAddresses = const [];

  @override
  void initState() {
    super.initState();
    _loadAddresses();
  }

  Future<void> _loadAddresses() async {
    try {
      final ifs = await NetworkInterface.list(type: InternetAddressType.IPv4);
      final addrs = [
        for (final i in ifs)
          for (final a in i.addresses)
            if (!a.isLoopback && !_dockerNet(a.address) && !i.name.startsWith('vEthernet') && !i.name.startsWith('docker') && !i.name.startsWith('br-'))
              a.address,
      ];
      if (mounted) setState(() => _lanAddresses = addrs);
    } catch (_) {}
  }

  static bool _dockerNet(String ip) => RegExp(r'^172\.(1[6-9]|2\d|3[01])\.').hasMatch(ip);

  Future<void> _act(Future<String?> action, {String? success}) async {
    final err = await action;
    if (mounted) showResult(context, err, success: success);
  }

  @override
  Widget build(BuildContext context) {
    final m = widget.model;
    final cs = Theme.of(context).colorScheme;
    final busy = m.busy != null;
    final state = m.state;
    final (icon, color, label, detail) = switch (state) {
      ServerState.running when m.setupNeeded => (Icons.pending, Colors.orange.shade700, 'Running, not set up yet', 'Finish the steps on the Setup page.'),
      ServerState.running => (Icons.check_circle, Colors.green.shade600, 'Running', 'Students can use the training site.'),
      ServerState.starting => (
        Icons.hourglass_top,
        Colors.orange.shade700,
        'Starting…',
        'The first start after installing downloads the server: a few minutes.',
      ),
      ServerState.stopped => (Icons.stop_circle, cs.onSurfaceVariant, 'Stopped', 'Students can\'t build or run code until it\'s started.'),
      ServerState.failed => (Icons.error, cs.error, 'Stopped after an error', 'See Logs for why, then Start it again.'),
      ServerState.unknown => (Icons.help, cs.onSurfaceVariant, 'Unknown', m.statusError ?? 'Checking…'),
    };

    return PageBody(
      title: 'Training server',
      subtitle: 'Runs the builds, simulations and AdvantageScope behind the training site.',
      children: [
        if (!m.backend.installed)
          const StatusLine(
            'The training server isn\'t installed on this computer, so these controls do nothing. Install the package (Linux) or frc190-training-setup.exe (Windows).',
            kind: StatusKind.error,
          ),
        for (final n in m.service?.notices ?? const <String>[]) StatusLine(n, kind: StatusKind.warn),
        Section(
          title: label,
          leading: Icon(icon, color: color, size: 32),
          children: [
            Text(detail),
            const SizedBox(height: 16),
            Wrap(
              spacing: 12,
              runSpacing: 8,
              children: [
                FilledButton.icon(
                  onPressed: busy || state == ServerState.running || state == ServerState.starting ? null : () => _act(m.start()),
                  icon: const Icon(Icons.play_arrow),
                  label: const Text('Start'),
                ),
                OutlinedButton.icon(
                  onPressed: busy || state == ServerState.stopped
                      ? null
                      : () => _act(m.stop(), success: Platform.isWindows ? 'Stopping. It shuts down within about 30 seconds.' : 'Stopped.'),
                  icon: const Icon(Icons.stop),
                  label: const Text('Stop'),
                ),
                OutlinedButton.icon(
                  onPressed: busy || state == ServerState.stopped ? null : () => _act(m.restart()),
                  icon: const Icon(Icons.restart_alt),
                  label: const Text('Restart'),
                ),
                if (m.setupNeeded) FilledButton.tonalIcon(onPressed: widget.goToSetup, icon: const Icon(Icons.checklist), label: const Text('Go to Setup')),
              ],
            ),
          ],
        ),
        Section(
          title: 'Start at boot',
          children: [
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('Start the server automatically when this computer starts'),
              subtitle: const Text('Turn this off at events, when this computer is needed for other things. Start still works by hand.'),
              value: m.pendingAutostart ?? m.service?.autostart ?? false,
              onChanged: busy || m.service?.autostart == null ? null : (on) => _act(m.setAutostart(on)),
            ),
          ],
        ),
        Section(
          title: 'Where to reach it',
          children: [
            _Address(label: 'On this computer', url: 'http://localhost:8787'),
            for (final a in _lanAddresses) _Address(label: 'From the local network', url: 'http://$a:8787'),
            if (m.setupStatus != null && m.setupStatus!.siteOrigin.isNotEmpty) ...[
              _Address(label: 'Training site', url: m.setupStatus!.siteOrigin),
              _Address(label: 'From the internet (tunnel)', url: m.setupStatus!.apiOrigin),
            ],
            const SizedBox(height: 8),
            Text(
              'Students use the training site; these addresses are for checking the server itself.',
              style: Theme.of(context).textTheme.bodySmall?.copyWith(color: cs.onSurfaceVariant),
            ),
          ],
        ),
        _UpdateSection(model: m),
        Section(
          title: 'About',
          children: [
            Text('Settings and setup are kept in ${m.backend.dataLocation}.'),
            const SizedBox(height: 4),
            Text(
              Platform.isWindows
                  ? 'To remove the server: Settings → Apps → Installed apps → FRC 190 Training Server → Uninstall.'
                  : 'To remove the server: sudo apt remove frc190-training (purge also deletes the setup).',
            ),
          ],
        ),
      ],
    );
  }
}

class _Address extends StatelessWidget {
  const _Address({required this.label, required this.url});
  final String label;
  final String url;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        children: [
          SizedBox(
            width: 200,
            child: Text(label, style: TextStyle(color: Theme.of(context).colorScheme.onSurfaceVariant)),
          ),
          Expanded(child: SelectableText(url)),
          IconButton(
            tooltip: 'Copy',
            icon: const Icon(Icons.copy, size: 18),
            onPressed: () => Clipboard.setData(ClipboardData(text: url)),
          ),
          IconButton(tooltip: 'Open in browser', icon: const Icon(Icons.open_in_new, size: 18), onPressed: () => launchUrl(Uri.parse(url))),
        ],
      ),
    );
  }
}

/// Windows: check for and install a newer version (the app, the launcher and the WSL distro, all in
/// one .msi). Linux: apt does it.
class _UpdateSection extends StatelessWidget {
  const _UpdateSection({required this.model});
  final AppModel model;

  @override
  Widget build(BuildContext context) {
    final m = model;
    final cs = Theme.of(context).colorScheme;
    // What the server itself is running, so an update can be seen to have landed.
    final serverVersion = m.health.up ? m.health.version : null;
    final running = serverVersion == null ? null : Text('The server is running version $serverVersion.');
    if (!m.backend.canUpdate) {
      return Section(
        title: 'Updates',
        children: [
          if (running != null) ...[running, const SizedBox(height: 4)],
          const Text(
            'Updates install automatically: every couple of minutes the server checks for a new version of itself and of this app, '
            'warns anyone in the IDE, and restarts on it 15 seconds later. This app restarts itself after an update.',
          ),
        ],
      );
    }
    final u = m.update;
    final busy = m.busy != null;
    final String line;
    if (m.installingVersion != null && m.installingByServer) {
      line =
          'The server is installing ${m.installingVersion}: it downloads it, warns anyone in the IDE, and installs it. '
          'This window closes during the install: open the app again from the Start menu in a few minutes.';
    } else if (m.installingVersion != null) {
      line =
          'Installing ${m.installingVersion}: this app closes now, and a progress bar shows the install. '
          'The server stops for a few minutes and starts again by itself; the setup is kept. The app opens again when it\'s done.';
    } else if (m.checkingUpdate) {
      line = 'Checking for updates…';
    } else if (m.updateError != null) {
      line = 'Couldn\'t check for updates: ${m.updateError}';
    } else if (u == null) {
      line = '';
    } else if (u.available) {
      line = 'Version ${u.latest} is available (this computer has ${u.current}).';
    } else {
      line = 'Up to date (version ${u.current}).';
    }
    return Section(
      title: 'Updates',
      children: [
        if (line.isNotEmpty) Text(line, style: TextStyle(color: m.updateError != null ? cs.error : null)),
        ?running,
        const SizedBox(height: 4),
        Text(
          'Updates install automatically: every couple of minutes the server checks for a new version, warns anyone in the IDE, '
          'and installs it 15 seconds later (this app closes during that). The button does the same right away.',
          style: Theme.of(context).textTheme.bodySmall?.copyWith(color: cs.onSurfaceVariant),
        ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 12,
          runSpacing: 8,
          children: [
            if (u?.available == true)
              FilledButton.icon(
                onPressed: busy || m.installingVersion != null
                    ? null
                    : () async {
                        final err = await m.installUpdate();
                        if (context.mounted) showResult(context, err);
                      },
                icon: const Icon(Icons.system_update_alt),
                label: Text('Update to ${u!.latest}'),
              ),
            OutlinedButton.icon(
              onPressed: m.checkingUpdate || m.installingVersion != null ? null : m.checkForUpdate,
              icon: const Icon(Icons.refresh),
              label: const Text('Check for updates'),
            ),
          ],
        ),
      ],
    );
  }
}
