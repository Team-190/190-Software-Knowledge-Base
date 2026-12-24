/**
 * Client for the self-hosted API docs (`npm run training -- apidocs` → /apidocs/). Loads the one
 * search index across every library, searches it, and resolves short references such as
 * `TalonFX#setControl`, `AutoBuilder.followPath` or `advantagekit:Logger` to a javadoc page.
 *
 * Shared by the /api page, the docs drawer (header button, <Api> links), the /api/how-to demo and the IDE's Docs tab.
 */

export const APIDOCS_BASE = '/apidocs';

/** `module`: the library's pages sit in a folder named for its Java module (the JDK's java.base). */
export type Lib = { id: string; title: string; version: string; module?: string };
type RawIndex = {
  stamp: Record<string, unknown>;
  libs: Lib[];
  types: [number, string, string][];
  members: [number, string, string | 0][];
  supers: Record<string, number[]>;
};

export type ApiType = { kind: 'type'; i: number; lib: Lib; pkg: string; name: string };
/** `type` declares the member; `via` is the subclass it was looked up through (TalonFX → CoreTalonFX). */
export type ApiMember = { kind: 'member'; type: ApiType; label: string; anchor: string; via?: ApiType };
export type ApiEntry = ApiType | ApiMember;

export class ApiIndex {
  readonly libs: Lib[];
  readonly types: ApiType[];
  readonly members: ApiMember[];
  private readonly supers: Record<string, number[]>;
  private readonly membersByType = new Map<number, ApiMember[]>();
  private readonly typesByName = new Map<string, ApiType[]>();

  constructor(raw: RawIndex) {
    this.libs = raw.libs;
    this.supers = raw.supers ?? {};
    this.types = raw.types.map(([li, pkg, name], i) => ({ kind: 'type', i, lib: raw.libs[li], pkg, name }));
    this.members = raw.members.map(([ti, label, anchor]) => ({
      kind: 'member',
      type: this.types[ti],
      label,
      anchor: anchor === 0 ? label : anchor,
    }));
    for (const m of this.members) {
      const list = this.membersByType.get(m.type.i) ?? [];
      list.push(m);
      this.membersByType.set(m.type.i, list);
    }
    for (const t of this.types) {
      // "Outer.Inner" is findable as "Inner" and "Outer.Inner".
      for (const key of new Set([t.name, t.name.slice(t.name.lastIndexOf('.') + 1)])) {
        const k = key.toLowerCase();
        this.typesByName.set(k, [...(this.typesByName.get(k) ?? []), t]);
      }
    }
  }

  /** The type's own members, then everything it inherits (nearest ancestor first). */
  membersOf(t: ApiType, inherited = true): ApiMember[] {
    const own = this.membersByType.get(t.i) ?? [];
    if (!inherited) return own;
    const out = [...own];
    for (const s of this.supers[t.i] ?? []) out.push(...(this.membersByType.get(s) ?? []).map((m) => ({ ...m, via: t })));
    return out;
  }

  /** Direct and indirect supertypes javadoc lists for a type. */
  supertypes(t: ApiType): ApiType[] {
    return (this.supers[t.i] ?? []).map((s) => this.types[s]);
  }

  private findTypes(ref: string): ApiType[] {
    let lib: string | undefined;
    let name = ref.trim();
    const colon = name.indexOf(':');
    if (colon > 0) {
      lib = name.slice(0, colon);
      name = name.slice(colon + 1);
    }
    const inLib = (t: ApiType) => !lib || t.lib.id === lib;
    // Fully qualified: org.wpilib.math.geometry.Rotation2d
    const fq = this.types.filter((t) => `${t.pkg}.${t.name}` === name && inLib(t));
    if (fq.length) return fq;
    const candidates = (this.typesByName.get(name.toLowerCase()) ?? []).filter(
      (t) => inLib(t) && (t.name === name || t.name.endsWith(`.${name}`) || t.name.toLowerCase() === name.toLowerCase()),
    );
    // A top-level `Map` beats a nested `FlexBuffers.Map`; exact case beats any case. On a tie, a robot
    // library's class beats Java's own (WPILib's Timer, not java.util.Timer): write `java:Timer` for that.
    const rank = (t: ApiType) => (t.name === name ? 0 : t.name.toLowerCase() === name.toLowerCase() ? 2 : 4) + (t.lib.id === 'java' ? 1 : 0);
    return candidates.sort((a, b) => rank(a) - rank(b));
  }

  private findMember(t: ApiType, member: string): ApiMember | undefined {
    const want = member.replace(/\s+/g, '');
    const all = this.membersOf(t);
    const plain = (l: string) => l.replace(/\s+/g, '');
    const exact = all.find((m) => plain(m.label) === want) ?? all.find((m) => plain(m.anchor) === want);
    if (exact) return exact;
    const named = all.filter((m) => m.label === want || m.label.startsWith(`${want}(`));
    if (named.length) return this.mostGeneral(named);
    return all.find((m) => m.label.toLowerCase().startsWith(want.toLowerCase()));
  }

  /**
   * Of several overloads, the one the others specialize: `setControl(ControlRequest)` rather than
   * `setControl(CoastOut)`, because CoastOut's supertypes include ControlRequest.
   */
  private mostGeneral(overloads: ApiMember[]): ApiMember {
    if (overloads.length === 1) return overloads[0];
    const params = (m: ApiMember) => (/\((.*)\)/.exec(m.label)?.[1] ?? '').split(',').map((p) => p.trim()).filter(Boolean);
    const covers = (general: string, specific: string) =>
      general === specific ||
      (this.typesByName.get(specific.toLowerCase()) ?? []).some((t) => this.supertypes(t).some((s) => s.name === general));
    let best = overloads[0];
    let bestScore = -1;
    for (const m of overloads) {
      const p = params(m);
      const score = overloads.filter((o) => {
        const q = params(o);
        return o !== m && q.length === p.length && q.every((x, i) => covers(p[i], x));
      }).length;
      if (score > bestScore) {
        best = m;
        bestScore = score;
      }
    }
    return best;
  }

  /**
   * Resolves a reference: `Type`, `Type#member`, `Type.member`, `Outer.Inner`, a fully qualified
   * name, or any of those with a `lib:` prefix. Members may include a signature: `bar(int,String)`.
   */
  resolve(ref: string): ApiEntry | undefined {
    const hash = ref.indexOf('#');
    if (hash >= 0) {
      const types = this.findTypes(ref.slice(0, hash));
      for (const t of types) {
        const m = this.findMember(t, ref.slice(hash + 1));
        if (m) return m;
      }
      return undefined;
    }
    const direct = this.findTypes(ref);
    if (direct.length) return direct[0];
    // Type.member: split at the last dot that isn't inside a signature.
    const sig = ref.indexOf('(');
    const head = sig >= 0 ? ref.slice(0, sig) : ref;
    const dot = head.lastIndexOf('.');
    if (dot <= 0) return undefined;
    return this.resolve(`${ref.slice(0, dot)}#${ref.slice(dot + 1)}`);
  }

  /** Fuzzy search: exact > prefix > camel-case initials > substring. Members via `Type.member`. */
  search(query: string, opts: { libs?: string[]; limit?: number } = {}): ApiEntry[] {
    const limit = opts.limit ?? 60;
    const q = query.trim();
    if (!q) return [];
    const libOk = (l: Lib) => !opts.libs?.length || opts.libs.includes(l.id);
    const split = /^(.+?)[#.]([a-z_]\w*\(?.*)$/.exec(q);
    const scored: { e: ApiEntry; s: number }[] = [];
    const consider = (e: ApiEntry, name: string, bonus = 0) => {
      const s = score(name, q.replace(/\(.*$/, ''));
      if (s > 0) scored.push({ e, s: s + bonus });
    };
    for (const t of this.types) if (libOk(t.lib)) consider(t, t.name.slice(t.name.lastIndexOf('.') + 1), 5);
    if (split) {
      // "TalonFX.setC" → members of matching types, inherited ones included.
      for (const t of this.findTypes(split[1])) {
        if (!libOk(t.lib)) continue;
        for (const m of this.membersOf(t)) {
          const s = score(m.label.replace(/\(.*$/, ''), split[2].replace(/\(.*$/, ''));
          if (s > 0) scored.push({ e: m, s: s + 20 });
        }
      }
    } else if (q.length >= 3) {
      for (const m of this.members) if (libOk(m.type.lib)) consider(m, m.label.replace(/\(.*$/, ''));
    }
    scored.sort((a, b) => b.s - a.s || entryName(a.e).length - entryName(b.e).length);
    const seen = new Set<string>();
    const out: ApiEntry[] = [];
    for (const { e } of scored) {
      const key = urlOf(e);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(e);
      if (out.length >= limit) break;
    }
    return out;
  }
}

function initials(name: string): string {
  return name.replace(/[^A-Z0-9]/g, '');
}

function score(name: string, q: string): number {
  if (!q) return 0;
  const n = name.toLowerCase();
  const ql = q.toLowerCase();
  if (n === ql) return 100;
  if (n.startsWith(ql)) return 70 - Math.min(20, name.length - q.length);
  if (/^[A-Z0-9]{2,}$/.test(q) && initials(name).startsWith(q)) return 55;
  // Camel-case humps: "rotTwo" or "RotT" matches "Rotation2d"-style names part by part.
  const humps = name.split(/(?=[A-Z])/).map((h) => h.toLowerCase());
  let hi = 0;
  let qi = 0;
  while (hi < humps.length && qi < ql.length) {
    let k = 0;
    while (k < humps[hi].length && qi < ql.length && humps[hi][k] === ql[qi]) {
      k++;
      qi++;
    }
    hi++;
  }
  if (qi === ql.length && ql.length >= 2) return 45;
  const at = n.indexOf(ql);
  if (at >= 0 && ql.length >= 3) return 30 - Math.min(15, at);
  return 0;
}

export function entryName(e: ApiEntry): string {
  return e.kind === 'type' ? e.name : `${(e.via ?? e.type).name}.${e.label}`;
}

export function typeUrl(t: ApiType): string {
  return `${APIDOCS_BASE}/${t.lib.id}/${t.lib.module ? `${t.lib.module}/` : ''}${t.pkg.replace(/\./g, '/')}/${t.name}.html`;
}

/** The javadoc page (and anchor) for an entry. Inherited members link to the declaring class. */
export function urlOf(e: ApiEntry): string {
  if (e.kind === 'type') return typeUrl(e);
  return `${typeUrl(e.type)}#${anchorOf(e)}`;
}

/** A member's anchor as it appears in a URL hash (javadoc ids are like `setControl(com.ctre...)`). */
export function anchorOf(m: ApiMember): string {
  return encodeURI(decodeURIComponent(m.anchor)).replace(/#/g, '%23');
}

let loading: Promise<ApiIndex> | undefined;

/** Loads /apidocs/index.json once per page. */
export function loadApiIndex(): Promise<ApiIndex> {
  loading ??= fetch(`${APIDOCS_BASE}/index.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`API docs index: HTTP ${r.status}. Run \`npm run training -- apidocs\`.`);
      return r.json() as Promise<RawIndex>;
    })
    .then((raw) => new ApiIndex(raw))
    .catch((e) => {
      loading = undefined;
      throw e;
    });
  return loading;
}
