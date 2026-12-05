import 'package:flutter_test/flutter_test.dart';
import 'package:frc190_training/backend/env_file.dart';

const example = '''# Optional overrides.
#SITE_ORIGIN=https://frc190code.com
#MAX_CONCURRENT_BUILDS=4

# Windows only
WSL_MEMORY=8GB
CUSTOM_THING=keep me
''';

void main() {
  test('reads set values, not commented-out ones', () {
    final env = EnvFile.parse(example);
    expect(env['WSL_MEMORY'], '8GB');
    expect(env['SITE_ORIGIN'], isNull);
    expect(env.example('SITE_ORIGIN'), 'https://frc190code.com');
  });

  test('round-trips unchanged', () {
    expect(EnvFile.parse(example).toString(), example);
    expect(EnvFile.parse('A=1\r\nB=2\r\n').toString(), 'A=1\r\nB=2\r\n');
    expect(EnvFile.parse('A=1').toString(), 'A=1');
    expect(EnvFile.parse('').toString(), '');
  });

  test('setting a commented key replaces its comment line in place', () {
    final env = EnvFile.parse(example)..set('MAX_CONCURRENT_BUILDS', '6');
    expect(env.toString(), example.replaceFirst('#MAX_CONCURRENT_BUILDS=4', 'MAX_CONCURRENT_BUILDS=6'));
  });

  test('setting an active key changes it; unknown keys and comments stay', () {
    final env = EnvFile.parse(example)..set('WSL_MEMORY', '4GB');
    final out = env.toString();
    expect(out, contains('WSL_MEMORY=4GB\n'));
    expect(out, contains('CUSTOM_THING=keep me\n'));
    expect(out, startsWith('# Optional overrides.\n'));
  });

  test('a new key is appended', () {
    final env = EnvFile.parse(example)..set('GITHUB_ORG', 'Team-190');
    expect(env.toString(), endsWith('CUSTOM_THING=keep me\nGITHUB_ORG=Team-190\n'));
  });

  test('empty unsets: the line becomes a comment again', () {
    final env = EnvFile.parse(example)..set('WSL_MEMORY', '');
    expect(env['WSL_MEMORY'], isNull);
    expect(env.toString(), contains('#WSL_MEMORY=8GB\n'));
  });

  test('keeps CRLF on new lines', () {
    final env = EnvFile.parse('A=1\r\n')..set('B', '2');
    expect(env.toString(), 'A=1\r\nB=2\r\n');
  });

  test('quotes values with spaces, and reads quoted values', () {
    final env = EnvFile.parse('')..set('X', 'a b');
    expect(env.toString(), 'X="a b"\n');
    expect(EnvFile.parse(env.toString())['X'], 'a b');
  });

  test('duplicates: the last wins, and setting removes the others', () {
    final env = EnvFile.parse('A=1\nA=2\n');
    expect(env['A'], '2');
    env.set('A', '3');
    expect(env.toString(), 'A=3\n');
  });
}
