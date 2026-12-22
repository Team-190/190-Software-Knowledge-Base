/**
 * What the student does on the IDE page and in its lesson pane, for the mentors' page (/mentor):
 * every click (what was clicked, and where), hints and "Why?" opened, quiz and Find it answers,
 * copying from the lesson, time on each lesson page and how far down it they got, tools opened,
 * the Driver Station's mode, and when the page is in view. Batched to the training server over the
 * project's console websocket (platform/server: takeActivity, mentor.ts for the event types).
 *
 * Clicks inside VS Code and the tools (AdvantageScope, Elastic, PathPlanner) aren't seen here:
 * they're other sites in frames. VS Code reports its own (platform/vscode-extension/src/activity.ts).
 */

export type TrackedEvent = { type: string; t: string; src?: 'lesson'; lesson?: string; data?: Record<string, unknown> };

const SEND_MS = 3_000;
const MAX_QUEUED = 3_000;
const LABEL_MAX = 80;

/** What a click landed on: the nearest button, link, tab or field, and a short label for it. */
function describe(target: EventTarget | null): Record<string, unknown> {
  const el = target instanceof Element ? target : null;
  if (!el) return {};
  const hit =
    el.closest('button, a, summary, input, select, textarea, label, [role="button"], [role="tab"], [role="radio"], [role="menuitem"], [role="checkbox"], [role="switch"], [role="option"]') ?? el;
  const text = (hit.getAttribute('aria-label') || hit.getAttribute('title') || (hit as HTMLElement).innerText || hit.textContent || '').replace(/\s+/g, ' ').trim();
  const out: Record<string, unknown> = { tag: hit.tagName.toLowerCase() };
  if (text) out.label = text.slice(0, LABEL_MAX);
  const role = hit.getAttribute('role');
  if (role) out.role = role;
  if (hit instanceof HTMLAnchorElement && hit.href) out.href = hit.href.slice(0, 300);
  if (hit instanceof HTMLInputElement) out.input = hit.type;
  if (hit.id) out.id = hit.id.slice(0, 80);
  // The section of the page it's in: the nearest landmark or labeled group.
  const region = hit.closest('[aria-label], nav, header, article, aside')?.getAttribute('aria-label');
  if (region && region !== out.label) out.region = region.slice(0, 60);
  // Nearest heading above it, in a lesson.
  const heading = hit.closest('article')
    ? Array.from(hit.ownerDocument.querySelectorAll('article h2, article h3')).filter((h) => h.compareDocumentPosition(hit) & Node.DOCUMENT_POSITION_FOLLOWING).at(-1)
    : undefined;
  if (heading?.textContent) out.heading = heading.textContent.replace(/\s+/g, ' ').trim().slice(0, 80);
  return out;
}

/** Which kind of `<details>` a toggle opened: the lesson's Hint (💡) and Why? blocks, or any other. */
function detailsKind(d: HTMLDetailsElement): 'hint' | 'why' | 'details' {
  const summary = d.querySelector('summary')?.textContent ?? '';
  if (summary.includes('💡')) return 'hint';
  if (Array.from(d.classList).some((c) => /why/i.test(c))) return 'why';
  return 'details';
}

export class ActivityTracker {
  private queue: TrackedEvent[] = [];
  private send?: (events: TrackedEvent[]) => boolean;
  private timer?: number;
  private lastActiveMinute = 0;
  /** The lesson id open in the pane (stamped on every event). */
  lesson?: string;
  /** The page in the lesson pane now: since when, how long it was in view, how far down they got. */
  private page?: { path: string; title: string; since: number; visibleMs: number; visibleSince?: number; maxScroll: number };

  constructor() {
    if (typeof window === 'undefined') return;
    this.timer = window.setInterval(() => this.flush(), SEND_MS);
  }

  /** Where batches go (the console websocket while it's open; nothing while it isn't). */
  connect(send: ((events: TrackedEvent[]) => boolean) | undefined): void {
    this.send = send;
    this.flush();
  }

  track(type: string, data?: Record<string, unknown>, src?: 'lesson'): void {
    this.queue.push({ type, t: new Date().toISOString(), ...(src ? { src } : {}), ...(this.lesson ? { lesson: this.lesson } : {}), ...(data ? { data } : {}) });
    if (this.queue.length > MAX_QUEUED) this.queue.splice(0, this.queue.length - MAX_QUEUED);
    if (type !== 'active') this.active('event', src);
  }

  /** Marks this minute active (once per minute). */
  private active(how: string, src?: 'lesson'): void {
    const m = Math.floor(Date.now() / 60_000);
    if (m === this.lastActiveMinute) return;
    this.lastActiveMinute = m;
    this.track('active', { how }, src);
  }

  flush(): void {
    if (!this.send || !this.queue.length) return;
    const batch = this.queue.slice(0, 400);
    if (this.send(batch)) this.queue.splice(0, batch.length);
  }

  /** The lesson pane shows another page: ends the last one (time on it, how far they scrolled). */
  pageShown(path: string, title: string, lesson: string | undefined, visible: boolean): void {
    this.pageLeft();
    this.lesson = lesson;
    const now = Date.now();
    this.page = { path, title, since: now, visibleMs: 0, visibleSince: visible ? now : undefined, maxScroll: 0 };
    this.track('page', { path, title }, 'lesson');
  }

  private pageLeft(): void {
    const p = this.page;
    if (!p) return;
    const now = Date.now();
    const visibleMs = p.visibleMs + (p.visibleSince ? now - p.visibleSince : 0);
    this.track('page-leave', { path: p.path, title: p.title, ms: now - p.since, visibleMs, maxScroll: Math.round(p.maxScroll * 100) / 100 }, 'lesson');
    this.page = undefined;
  }

  /** The lesson pane was shown or hidden (or the browser tab was). */
  lessonVisible(visible: boolean): void {
    const p = this.page;
    if (!p) return;
    const now = Date.now();
    if (visible && !p.visibleSince) p.visibleSince = now;
    if (!visible && p.visibleSince) {
      p.visibleMs += now - p.visibleSince;
      p.visibleSince = undefined;
    }
  }

  /**
   * Listens to a document: the IDE page itself, or the page in the lesson pane (same site, so its
   * document is reachable; called again each time it loads). Returns the detach.
   */
  attach(doc: Document, area: 'ide' | 'lesson'): () => void {
    const win = doc.defaultView;
    if (!win) return () => undefined;
    const src = area === 'lesson' ? ('lesson' as const) : undefined;
    const off: (() => void)[] = [];
    const on = <K extends keyof DocumentEventMap>(type: K, fn: (e: DocumentEventMap[K]) => void, target: Document | Window = doc) => {
      target.addEventListener(type, fn as EventListener, { capture: true, passive: true });
      off.push(() => target.removeEventListener(type, fn as EventListener, { capture: true }));
    };
    on('click', (e) => {
      const view = doc.documentElement;
      this.track(
        'click',
        {
          ...describe(e.target),
          x: Math.round(e.clientX),
          y: Math.round(e.clientY),
          w: view.clientWidth,
          h: view.clientHeight,
          ...(area === 'lesson' ? { scrollY: Math.round(win.scrollY), page: win.location.pathname } : {}),
          ...(e.button ? { button: e.button } : {}),
          ...(e.detail > 1 ? { clicks: e.detail } : {}),
        },
        src,
      );
    });
    on('contextmenu', (e) => this.track('right-click', { ...describe(e.target), x: Math.round(e.clientX), y: Math.round(e.clientY) }, src));
    // `toggle` doesn't bubble, but capture still sees it.
    on('toggle' as keyof DocumentEventMap, (e: Event) => {
      const d = e.target;
      if (!(d instanceof HTMLDetailsElement)) return;
      this.track('toggle', { kind: detailsKind(d), open: d.open, summary: (d.querySelector('summary')?.textContent ?? '').trim().slice(0, LABEL_MAX) }, src);
    });
    on('copy', () => {
      const text = win.getSelection()?.toString() ?? '';
      if (text) this.track('copy', { chars: text.length, text: text.slice(0, 2000) }, src);
    });
    on('keydown', () => this.active('key', src));
    on('mousemove', () => this.active('mouse', src));
    on('wheel', () => this.active('scroll', src));
    if (area === 'lesson') {
      const onScroll = () => {
        this.active('scroll', src);
        const view = doc.documentElement;
        const depth = view.scrollHeight > view.clientHeight ? (win.scrollY + view.clientHeight) / view.scrollHeight : 1;
        if (this.page && depth > this.page.maxScroll) this.page.maxScroll = Math.min(1, depth);
      };
      win.addEventListener('scroll', onScroll, { passive: true });
      off.push(() => win.removeEventListener('scroll', onScroll));
      onScroll();
    } else {
      on('visibilitychange', () => {
        this.track('visibility', { visible: doc.visibilityState === 'visible' });
        this.lessonVisible(doc.visibilityState === 'visible');
        if (doc.visibilityState === 'hidden') this.flush();
      });
      // Focus going into a frame (VS Code, a tool) blurs this window too: say where it went.
      const onBlur = () =>
        setTimeout(() => {
          const el = doc.activeElement;
          this.track('focus', { where: el instanceof HTMLIFrameElement ? el.title || 'frame' : doc.hasFocus() ? 'ide' : 'away' });
        }, 0);
      const onFocus = () => this.track('focus', { where: 'ide' });
      win.addEventListener('blur', onBlur);
      win.addEventListener('focus', onFocus);
      off.push(() => win.removeEventListener('blur', onBlur), () => win.removeEventListener('focus', onFocus));
      const onResize = () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => this.track('resize', { w: win.innerWidth, h: win.innerHeight }), 1000);
      };
      let resizeTimer: ReturnType<typeof setTimeout> | undefined;
      win.addEventListener('resize', onResize);
      off.push(() => win.removeEventListener('resize', onResize));
      const onHide = () => {
        this.pageLeft();
        this.flush();
      };
      win.addEventListener('pagehide', onHide);
      off.push(() => win.removeEventListener('pagehide', onHide));
    }
    return () => off.forEach((f) => f());
  }

  dispose(): void {
    this.pageLeft();
    this.flush();
    if (this.timer) window.clearInterval(this.timer);
  }
}
