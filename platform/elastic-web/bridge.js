// FRC 190 training platform: runs before Elastic's own code (platform/elastic-web/build.sh adds it).
// Elastic is unmodified. /elastic/?nt=<websocket URL>&project=<id>
//   nt       where this student's simulator publishes NetworkTables: the training server's proxy.
//            Elastic only knows ws://<address>:<port>/nt/Elastic, so those connections go there.
//   project  keeps one saved layout per project (Elastic has a single one).
(() => {
  const params = new URLSearchParams(location.search);

  const proxy = (() => {
    try {
      const url = new URL(params.get('nt') ?? '');
      // Only a server in this site's own domain: a link can't point the dashboard anywhere else.
      const same = url.hostname === location.hostname || url.hostname.endsWith('.' + location.hostname);
      return ['ws:', 'wss:'].includes(url.protocol) && same ? url.href.replace(/\/+$/, '') : undefined;
    } catch {
      return undefined;
    }
  })();
  if (proxy) {
    // "localhost" is the address it then shows, whatever was picked in its settings before.
    localStorage.setItem('flutter.ip_address_mode', '3');
    localStorage.setItem('flutter.ip_address', '"127.0.0.1"');
    window.WebSocket = new Proxy(window.WebSocket, {
      construct(Native, [url, ...protocols]) {
        const nt = /^ws:\/\/[^/]+\/nt\/(\w+)$/.exec(String(url));
        if (nt) return new Native(`${proxy}/${nt[1]}`, ...protocols);
        // Elastic also looks for a Driver Station program on this computer, every second. There's
        // none here, and Chrome asks the student for permission to reach local programs: leave it
        // "connecting" forever instead.
        if (/:6768\/ipws$/.test(String(url))) return Object.assign(new EventTarget(), { readyState: 0, protocol: '', binaryType: 'blob', send() {}, close() {} });
        return new Native(url, ...protocols);
      },
    });
  }

  const project = params.get('project');
  if (project && /^[a-z0-9-]+$/.test(project)) {
    const LIVE = 'flutter.layout'; // where Elastic's shared_preferences keeps its layout
    const saved = `frc190.elastic.layout.${project}`;
    const layout = localStorage.getItem(saved);
    if (layout === null) localStorage.removeItem(LIVE);
    else localStorage.setItem(LIVE, layout);
    // Saving the dashboard (Ctrl+S in Elastic) saves this project's.
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      setItem.call(this, key, value);
      if (this === localStorage && key === LIVE) setItem.call(this, saved, value);
    };
  }

  // "Unsaved changes" would hold up leaving the IDE, also when the server restarts for an update.
  Object.defineProperty(window, 'onbeforeunload', { get: () => null, set: () => {} });
})();
