/// The server's optional overrides file (.env): KEY=value lines with comments.
///
/// Editing keeps everything the form doesn't know about: comments, unknown keys, blank lines and
/// the file's line endings (Windows' .env may have CRLF).
class EnvFile {
  EnvFile._(this._lines, this._eol, this._trailingNewline);

  factory EnvFile.parse(String text) {
    final eol = text.contains('\r\n') ? '\r\n' : '\n';
    final trailing = text.isEmpty || text.endsWith('\n');
    final body = trailing && text.isNotEmpty ? text.substring(0, text.length - (text.endsWith('\r\n') ? 2 : 1)) : text;
    final lines = text.isEmpty ? <String>[] : body.split(RegExp(r'\r?\n'));
    return EnvFile._(lines, eol, trailing);
  }

  final List<String> _lines;
  final String _eol;
  final bool _trailingNewline;

  static final _active = RegExp(r'^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$');
  static final _commented = RegExp(r'^\s*#\s*([A-Za-z_][A-Za-z0-9_]*)=(.*)$');

  /// The value set for [key], or null when it isn't set (missing, or only in a comment).
  String? operator [](String key) {
    for (final line in _lines.reversed) {
      final m = _active.firstMatch(line);
      if (m != null && m.group(1) == key) return _unquote(m.group(2)!.trim());
    }
    return null;
  }

  /// The example value from a commented-out line (`#KEY=value`), shown as the default.
  String? example(String key) {
    for (final line in _lines) {
      final m = _commented.firstMatch(line);
      if (m != null && m.group(1) == key) return _unquote(m.group(2)!.trim());
    }
    return null;
  }

  /// Sets [key]. An empty or null value unsets it: the line goes back to being a comment.
  void set(String key, String? value) {
    final v = value?.trim() ?? '';
    final activeAt = <int>[];
    for (var i = 0; i < _lines.length; i++) {
      final m = _active.firstMatch(_lines[i]);
      if (m != null && m.group(1) == key) activeAt.add(i);
    }
    if (v.isEmpty) {
      for (final i in activeAt) {
        _lines[i] = '#${_lines[i].trimLeft()}';
      }
      return;
    }
    final line = '$key=${_quote(v)}';
    if (activeAt.isNotEmpty) {
      // Keep the last one (it wins), drop earlier duplicates.
      _lines[activeAt.last] = line;
      for (final i in activeAt.reversed.skip(1)) {
        _lines.removeAt(i);
      }
      return;
    }
    for (var i = 0; i < _lines.length; i++) {
      final m = _commented.firstMatch(_lines[i]);
      if (m != null && m.group(1) == key) {
        _lines[i] = line;
        return;
      }
    }
    _lines.add(line);
  }

  @override
  String toString() => _lines.join(_eol) + (_trailingNewline && _lines.isNotEmpty ? _eol : '');

  static String _unquote(String v) {
    if (v.length >= 2 && ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))) {
      return v.substring(1, v.length - 1);
    }
    return v;
  }

  static String _quote(String v) => RegExp(r'''[\s#"'$\\]''').hasMatch(v) ? '"${v.replaceAll(r'\', r'\\').replaceAll('"', r'\"')}"' : v;
}

/// The overrides the Settings page shows. Everything else in .env is kept as it is.
class EnvSetting {
  const EnvSetting(this.key, this.label, this.help, {this.windowsOnly = false, this.numeric = false});
  final String key;
  final String label;
  final String help;
  final bool windowsOnly;
  final bool numeric;
}

const envSettings = <EnvSetting>[
  EnvSetting('SITE_ORIGIN', 'Site address', 'Where the training site lives. The tunnel\'s routes must match.'),
  EnvSetting('API_ORIGIN', 'API address', 'Where this server is reached from the internet (through the tunnel).'),
  EnvSetting('ASCOPE_ORIGIN', 'AdvantageScope address', 'Where AdvantageScope Lite is reached (through the tunnel).'),
  EnvSetting('COOKIE_DOMAIN', 'Cookie domain', 'Shared by the site and the API, for example .frc190code.com.'),
  EnvSetting('GITHUB_ORG', 'GitHub organization', 'The organization that holds the students\' repos.'),
  EnvSetting('GITHUB_MENTOR_TEAM', 'Mentor team', 'The GitHub team (in that organization) whose members are mentors.'),
  EnvSetting('RUNNER_IMAGE', 'Build sandbox image', 'The Docker image student code is built and simulated in.'),
  EnvSetting('MAX_CONCURRENT_BUILDS', 'Builds at once', 'About the number of CPU cores. Each build uses about 1.5–2 GB of RAM.', numeric: true),
  EnvSetting(
    'WSL_MEMORY',
    'Memory limit',
    'The most memory the server may use, for example 8GB. Lower it on a computer that does other work at events.',
    windowsOnly: true,
  ),
  EnvSetting('WSL_PROCESSORS', 'Processor limit', 'The most CPU cores the server may use.', windowsOnly: true, numeric: true),
];
