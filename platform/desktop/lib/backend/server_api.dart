import 'dart:convert';

import 'package:http/http.dart' as http;

/// The server answers on this port on this computer (on Windows, WSL forwards it).
final localServer = Uri.parse('http://localhost:8787');

/// GET /healthz: whether the server answers, whether it still needs setting up, and its build.
class Health {
  const Health({required this.up, this.setupNeeded = false, this.version});
  final bool up;
  final bool setupNeeded;

  /// The running server's build number ("dev" outside CI), or null when it doesn't say.
  final String? version;
}

Future<Health> checkHealth(http.Client client, {Uri? base}) async {
  try {
    final res = await client.get((base ?? localServer).resolve('/healthz')).timeout(const Duration(seconds: 3));
    if (res.statusCode != 200) return const Health(up: false);
    final j = jsonDecode(res.body) as Map<String, dynamic>;
    return Health(up: j['ok'] == true, setupNeeded: j['setup'] == 'needed', version: j['version'] as String?);
  } catch (_) {
    return const Health(up: false);
  }
}

/// What the setup page knows (GET /setup/status).
class SetupStatus {
  SetupStatus.fromJson(Map<String, dynamic> j)
    : org = (j['org'] as String?) ?? '',
      siteOrigin = (j['siteOrigin'] as String?) ?? '',
      apiOrigin = (j['apiOrigin'] as String?) ?? '',
      githubSlug = (j['github'] as Map<String, dynamic>?)?['slug'] as String?,
      githubInstalled = (j['github'] as Map<String, dynamic>?)?['installed'] as bool?,
      githubError = (j['github'] as Map<String, dynamic>?)?['error'] as String?,
      tunnelSaved = ((j['tunnel'] as Map<String, dynamic>?)?['saved'] as bool?) ?? false,
      tunnelReach = ((j['tunnel'] as Map<String, dynamic>?)?['reach'] as String?) ?? 'down';

  final String org;
  final String siteOrigin;
  final String apiOrigin;

  /// Null until the GitHub App is created.
  final String? githubSlug;

  /// Whether the App is installed on the organization. Null when unknown.
  final bool? githubInstalled;
  final String? githubError;
  final bool tunnelSaved;

  /// 'this': the API address reaches this server through the tunnel. 'other': it reaches a
  /// different server. 'down': it doesn't answer (yet).
  final String tunnelReach;

  bool get githubDone => githubSlug != null && githubInstalled == true;
  bool get tunnelDone => tunnelSaved && tunnelReach == 'this';
  bool get done => githubDone && tunnelDone;
}

class SetupException implements Exception {
  SetupException(this.message, {this.statusCode});
  final String message;
  final int? statusCode;
  @override
  String toString() => message;
}

/// Talks to the setup page's API (platform/server/src/setup.ts) the way its own page does: trade
/// the setup code for the frc190_setup cookie, then send it with every request, and our Origin
/// with every POST.
class SetupClient {
  SetupClient(this._client, this.code, {Uri? base}) : base = base ?? localServer;

  final http.Client _client;
  final String code;
  final Uri base;
  String? _cookie;

  String get _origin => '${base.scheme}://${base.authority}';

  /// The setup page in a browser. [github]: go straight on to creating the GitHub App.
  /// [section] scrolls the page to that section (the fragment survives the code-for-cookie redirect).
  Uri browserUrl({bool github = false, String? section}) =>
      base.resolve('/setup').replace(queryParameters: {'code': code, if (github) 'next': 'github'}, fragment: section);

  Future<void> signIn() async {
    final req = http.Request('GET', base.resolve('/setup').replace(queryParameters: {'code': code}))..followRedirects = false;
    final res = await http.Response.fromStream(await _client.send(req).timeout(const Duration(seconds: 10)));
    if (res.statusCode == 403) throw SetupException('The setup code is out of date. Try again.', statusCode: 403);
    final setCookie = res.headers['set-cookie'] ?? '';
    final m = RegExp(r'frc190_setup=([^;,\s]+)').firstMatch(setCookie);
    if (res.statusCode != 302 || m == null) {
      throw SetupException('The server didn\'t accept the setup code (HTTP ${res.statusCode}).', statusCode: res.statusCode);
    }
    _cookie = m.group(1);
  }

  Map<String, String> _headers({bool post = false}) => {
    'cookie': 'frc190_setup=$_cookie',
    if (post) 'origin': _origin,
    if (post) 'content-type': 'application/json',
  };

  Future<Map<String, dynamic>> _call(String method, String path, [Map<String, Object?>? body]) async {
    if (_cookie == null) await signIn();
    Future<http.Response> send() => method == 'GET'
        ? _client.get(base.resolve(path), headers: _headers()).timeout(const Duration(seconds: 20))
        : _client.post(base.resolve(path), headers: _headers(post: true), body: jsonEncode(body ?? {})).timeout(const Duration(seconds: 60));
    var res = await send();
    if (res.statusCode == 403 && !res.body.contains('origin')) {
      // The cookie expired (12 h) or the server restarted with a new code: sign in again once.
      await signIn();
      res = await send();
    }
    Map<String, dynamic>? j;
    try {
      j = jsonDecode(res.body) as Map<String, dynamic>;
    } catch (_) {}
    if (res.statusCode >= 400 || j == null) {
      final msg = (j?['error'] ?? j?['message']) as String?;
      throw SetupException(msg ?? 'The server answered HTTP ${res.statusCode}.', statusCode: res.statusCode);
    }
    return j;
  }

  Future<SetupStatus> status() async => SetupStatus.fromJson(await _call('GET', '/setup/status'));

  /// Saves the Cloudflare Tunnel token (or the whole `cloudflared service install ...` command).
  Future<void> saveTunnelToken(String token) => _call('POST', '/setup/tunnel', {'token': token.trim()});

  /// The finished setup, encrypted with [passphrase], as the contents of a file.
  Future<String> exportSetup(String passphrase) async => (await _call('POST', '/setup/export', {'passphrase': passphrase}))['file'] as String;

  Future<void> importSetup(String file, String passphrase) => _call('POST', '/setup/import', {'file': file, 'passphrase': passphrase});

  Future<List<Person>> people() async {
    try {
      final j = await _call('GET', '/setup/people');
      return [for (final p in (j['people'] as List)) Person.fromJson(p as Map<String, dynamic>)];
    } on SetupException catch (e) {
      if (e.statusCode == 404) throw SetupException("The server can't list people: it isn't set up yet, or it needs updating.", statusCode: 404);
      rethrow;
    }
  }

  /// Everyone with a log on this server (GET /setup/students), most recently active first.
  Future<List<StudentLogInfo>> students() async {
    try {
      final j = await _call('GET', '/setup/students');
      return [for (final s in (j['students'] as List)) StudentLogInfo.fromJson(s as Map<String, dynamic>)];
    } on SetupException catch (e) {
      if (e.statusCode == 404) throw SetupException('The server keeps no student logs yet: it needs updating.', statusCode: 404);
      rethrow;
    }
  }

  /// The end of [login]'s own log, oldest first (`GET /setup/students/<login>/log`).
  Future<List<StudentLogEntry>> studentLog(String login, {int lines = 2000}) async {
    final j = await _call('GET', '/setup/students/${Uri.encodeComponent(login)}/log?lines=$lines');
    return StudentLogEntry.parseAll([for (final l in (j['lines'] as List)) l as String]);
  }

  /// Signs [login] out now. They can sign in again with GitHub.
  Future<KickResult> kick(String login) async => KickResult.fromJson(await _call('POST', '/setup/people/kick', {'login': login}));
}

/// Someone using the server now (GET /setup/people).
class Person {
  Person.fromJson(Map<String, dynamic> j)
    : login = j['login'] as String,
      name = (j['name'] as String?) ?? '',
      mentor = j['mentor'] == true,
      ip = j['ip'] as String?,
      since = DateTime.fromMillisecondsSinceEpoch((j['since'] as num).toInt()),
      lastSeen = DateTime.fromMillisecondsSinceEpoch((j['lastSeen'] as num).toInt()),
      active = j['active'] == true,
      projects = [for (final p in (j['projects'] as List? ?? const [])) p as String],
      connections = (j['connections'] as num?)?.toInt() ?? 0;

  final String login;
  final String name;
  final bool mentor;
  final String? ip;

  /// When they came online (this time).
  final DateTime since;
  final DateTime lastSeen;

  /// Did something in the last two minutes, or has the IDE open. Otherwise idle: they drop off
  /// the list after ten minutes.
  final bool active;
  final List<String> projects;
  final int connections;
}

/// What signing someone out did (POST /setup/people/kick).
class KickResult {
  KickResult.fromJson(Map<String, dynamic> j)
    : wasOn = j['wasOn'] == true,
      saved = [for (final p in (j['saved'] as List? ?? const [])) p as String];
  final bool wasOn;

  /// Projects whose work was saved (committed and pushed) as they were signed out.
  final List<String> saved;
}

/// Someone with a log on the server (GET /setup/students).
class StudentLogInfo {
  StudentLogInfo.fromJson(Map<String, dynamic> j)
    : login = j['login'] as String,
      lastWrite = DateTime.fromMillisecondsSinceEpoch((j['lastWrite'] as num).toInt()),
      on = j['on'] == true;
  final String login;

  /// When something last happened in their log.
  final DateTime lastWrite;

  /// On the server right now (the People list).
  final bool on;
}

/// One entry of a student's log (platform/server/src/student-log.ts): a line
/// `<ISO time> [<project>] <text>`, then its detail lines (indented by two spaces).
class StudentLogEntry {
  StudentLogEntry({required this.time, this.project, required this.text, this.details = const []});
  final DateTime? time;
  final String? project;
  final String text;
  final List<String> details;

  static final _line = RegExp(r'^(\d{4}-\d\d-\d\dT[\d:.]+Z) (?:\[([^\]]+)\] )?(.*)$');

  static List<StudentLogEntry> parseAll(List<String> lines) {
    final out = <StudentLogEntry>[];
    for (final l in lines) {
      final m = _line.firstMatch(l);
      if (m != null) {
        out.add(StudentLogEntry(time: DateTime.tryParse(m.group(1)!)?.toLocal(), project: m.group(2), text: m.group(3)!, details: []));
      } else if (l.startsWith('  ') && out.isNotEmpty) {
        out.last.details.add(l.substring(2));
      } else {
        out.add(StudentLogEntry(time: null, text: l, details: []));
      }
    }
    return out;
  }

  /// How it reads at a glance: something went wrong, went well, or neither.
  StudentLogTone get tone {
    final t = text.toLowerCase();
    if (RegExp(r"failed|didn't|couldn't|ended by itself|conflicted|don't pass|tried to sign in|was signed out by").hasMatch(t)) {
      return StudentLogTone.bad;
    }
    if (RegExp(r'\bok\b|all \d+ pass').hasMatch(t)) return StudentLogTone.good;
    return StudentLogTone.plain;
  }
}

enum StudentLogTone { good, bad, plain }
