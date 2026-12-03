import { describe, expect, it } from 'vitest';
import { PathError, normalizeRelative, resolveInWorkspace } from '../src/paths.js';

const root = '/srv/ws/alice/xrp';

describe('normalizeRelative', () => {
  it.each(['../etc/passwd', 'src/../../x', '/etc/passwd', '..', '.', '', 'src\\..\\x', 'a\0b'])(
    'rejects %j',
    (p) => expect(() => normalizeRelative(p)).toThrow(PathError),
  );
  it.each(['.git/config', 'src/.git/x', 'build/libs/a.jar', '.gradle/x'])('hides %s', (p) =>
    expect(() => normalizeRelative(p)).toThrow(/not allowed/),
  );
  it('normalizes redundant segments', () => {
    expect(normalizeRelative('src/main/./java//Robot.java')).toBe('src/main/java/Robot.java');
  });
});

describe('resolveInWorkspace', () => {
  it('allows writing source files', () => {
    expect(resolveInWorkspace(root, 'src/main/java/first/Main.java', 'write')).toBe(
      `${root}/src/main/java/first/Main.java`,
    );
  });
  it('allows reading but not writing build.gradle and vendordeps', () => {
    expect(resolveInWorkspace(root, 'build.gradle', 'read')).toBe(`${root}/build.gradle`);
    expect(resolveInWorkspace(root, 'vendordeps/XRPVendordep.json', 'read')).toContain('vendordeps');
    expect(() => resolveInWorkspace(root, 'build.gradle', 'write')).toThrow(/not allowed/);
    expect(() => resolveInWorkspace(root, 'vendordeps/x.json', 'write')).toThrow(/not allowed/);
  });
  it('rejects files outside the allow-list', () => {
    expect(() => resolveInWorkspace(root, 'gradlew', 'write')).toThrow(/not allowed/);
    expect(() => resolveInWorkspace(root, 'secrets.txt', 'read')).toThrow(/not allowed/);
  });
});

describe('relative workspace roots', () => {
  it('resolves against an absolute root', () => {
    expect(resolveInWorkspace('rel/ws', 'src/A.java', 'read')).toBe(`${process.cwd()}/rel/ws/src/A.java`);
  });
});
