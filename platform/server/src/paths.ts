import path from 'node:path';

/** Paths in a student workspace the IDE may write. Everything else is read-only or hidden. */
const WRITABLE_PREFIXES = ['src/'];
/** Paths the IDE may read but not write (so students can see, but not break, the toolchain). */
const READABLE_FILES = ['build.gradle', 'settings.gradle', '.wpilib/wpilib_preferences.json'];
const READABLE_PREFIXES = [...WRITABLE_PREFIXES, 'vendordeps/'];
export const HIDDEN_SEGMENTS = new Set(['.git', 'build', 'bin', '.gradle', 'node_modules']);

/**
 * Which rules apply: `course` = a training repo (only src/ is the student's; the course owns the
 * rest). `team` = one of the team's real robot repos (team-repos.json): everything is editable
 * except the build and its dependencies, which the offline sandbox couldn't download anyway, and
 * CI workflows (pushing those needs a permission the App doesn't have).
 */
export type PathPolicy = 'course' | 'team';
const TEAM_READONLY_FILES = ['build.gradle', 'settings.gradle', 'gradlew', 'gradlew.bat', 'gradle.properties'];
const TEAM_READONLY_PREFIXES = ['vendordeps/', 'gradle/', '.wpilib/', '.github/'];

export class PathError extends Error {
  constructor(
    message: string,
    readonly status: number = 400,
  ) {
    super(message);
  }
}

/** Normalizes a client-supplied relative path, rejecting traversal and absolute paths. */
export function normalizeRelative(rel: string): string {
  if (typeof rel !== 'string' || rel.length === 0 || rel.length > 512) {
    throw new PathError('invalid path');
  }
  if (rel.includes('\0') || rel.includes('\\')) throw new PathError('invalid path');
  if (path.posix.isAbsolute(rel)) throw new PathError('path must be relative');
  const normalized = path.posix.normalize(rel);
  if (normalized === '.' || normalized.startsWith('../') || normalized === '..') {
    throw new PathError('path escapes workspace');
  }
  if (normalized.split('/').some((seg) => HIDDEN_SEGMENTS.has(seg))) {
    throw new PathError('path not allowed', 403);
  }
  return normalized;
}

export function isReadable(rel: string, policy: PathPolicy = 'course'): boolean {
  if (policy === 'team') return true; // hidden segments were already refused
  return READABLE_FILES.includes(rel) || READABLE_PREFIXES.some((p) => rel.startsWith(p));
}

export function isWritable(rel: string, policy: PathPolicy = 'course'): boolean {
  if (policy === 'team') return !TEAM_READONLY_FILES.includes(rel) && !TEAM_READONLY_PREFIXES.some((p) => rel.startsWith(p));
  return WRITABLE_PREFIXES.some((p) => rel.startsWith(p));
}

/** Resolves a client path inside root for the given access, or throws PathError. */
export function resolveInWorkspace(rootIn: string, rel: string, access: 'read' | 'write', policy: PathPolicy = 'course'): string {
  const root = path.resolve(rootIn);
  const normalized = normalizeRelative(rel);
  if (access === 'write' ? !isWritable(normalized, policy) : !isReadable(normalized, policy)) {
    throw new PathError(`${access} not allowed for ${normalized}`, 403);
  }
  const abs = path.resolve(root, normalized);
  if (abs !== root && !abs.startsWith(root + path.sep)) throw new PathError('path escapes workspace');
  return abs;
}
