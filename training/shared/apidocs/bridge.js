// Added to every generated javadoc page by `npm run training -- apidocs` (--add-script).
// Lets a lesson page (same origin, through an iframe) point at part of a javadoc page:
//   postMessage({ type: 'frc190:highlight', anchor: 'setControl(com.ctre...ControlRequest)' })
//   postMessage({ type: 'frc190:tour', steps: [{ region: 'methods', say: '...' }], active: 0 })
// A region is one of the names in REGIONS below, or "member:<anchor>" for one field/method.
// The page answers with { type: 'frc190:ready', href, title } whenever it loads.
(function () {
  'use strict';

  var REGIONS = {
    title: function () { return document.querySelector('main .header h1, main h1.title'); },
    declaration: function () { return document.querySelector('#class-description .type-signature, .class-description .type-signature'); },
    inheritance: function () { return document.querySelector('main .header .inheritance'); },
    description: function () { return document.querySelector('#class-description .type-signature ~ .block, #class-description .block'); },
    nested: function () { return document.getElementById('nested-class-summary'); },
    fields: function () { return document.getElementById('field-summary'); },
    constructors: function () { return document.getElementById('constructor-summary'); },
    methods: function () { return document.getElementById('method-summary'); },
    inherited: function () { return document.querySelector('#method-summary .inherited-list'); },
    details: function () { return document.getElementById('method-detail'); },
    search: function () { return document.getElementById('search-input'); },
  };

  function find(region) {
    if (!region) return null;
    if (region.indexOf('member:') === 0) return document.getElementById(region.slice(7));
    var f = REGIONS[region];
    return f ? f() : null;
  }

  function clear() {
    var old = document.querySelectorAll('.frc190-highlight');
    for (var i = 0; i < old.length; i++) old[i].classList.remove('frc190-highlight');
    var callouts = document.querySelectorAll('.frc190-callout');
    for (var j = 0; j < callouts.length; j++) callouts[j].remove();
  }

  function mark(el) {
    if (!el) return;
    // A member's anchor is on its <section>; for a summary row, highlight the whole row.
    el.classList.add('frc190-highlight');
    // A Method Summary tab ("Static Methods"): show what it does by switching to it.
    if (el.getAttribute('role') === 'tab' && typeof el.click === 'function') el.click();
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  function callout(el, n, say) {
    var box = document.createElement('div');
    box.className = 'frc190-callout';
    box.setAttribute('data-n', String(n));
    box.textContent = say.replace(/`/g, '');
    document.body.appendChild(box);
    var r = el.getBoundingClientRect();
    var top = r.top + window.scrollY - box.offsetHeight - 10;
    if (top < window.scrollY + 60) top = r.bottom + window.scrollY + 10;
    var left = Math.min(r.left + window.scrollX, window.scrollX + document.documentElement.clientWidth - box.offsetWidth - 10);
    box.style.top = top + 'px';
    box.style.left = Math.max(10, left) + 'px';
  }

  function highlight(anchor) {
    clearTimeout(pendingCallout);
    clear();
    if (!anchor) return;
    var el = document.getElementById(anchor) || find(anchor);
    mark(el);
  }

  var pendingCallout = null;

  function tour(steps, active) {
    clearTimeout(pendingCallout);
    clear();
    if (!steps || !steps.length) return;
    var i = Math.max(0, Math.min(active || 0, steps.length - 1));
    var el = find(steps[i].region);
    if (!el) return;
    mark(el);
    // The page may get the same step twice (load + ready); only the last one draws a callout.
    if (steps[i].say) pendingCallout = setTimeout(function () { callout(el, i + 1, steps[i].say); }, 350);
  }

  window.addEventListener('message', function (ev) {
    if (ev.origin !== window.location.origin) return;
    var m = ev.data || {};
    if (m.type === 'frc190:highlight') highlight(m.anchor);
    else if (m.type === 'frc190:tour') tour(m.steps, m.active);
  });

  function ready() {
    if (window.parent !== window) {
      document.documentElement.classList.add('frc190-embedded');
      window.parent.postMessage({ type: 'frc190:ready', href: window.location.href, title: document.title }, window.location.origin);
    }
    // Deep links like Foo.html#bar(int) also get the highlight outside a lesson.
    if (window.location.hash) highlight(decodeURIComponent(window.location.hash.slice(1)));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
  else ready();
})();
