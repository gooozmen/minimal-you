/* Minimal You Motion — tells the theme where a menu came from.
   It only measures the pressed element and sets CSS variables on the menu;
   all the animation itself lives in the Minimal You theme (.menu.you-morph). */
const { Plugin } = require('obsidian');

const SOURCE = [
  '.clickable-icon', 'button', '.tree-item-self', '.nav-file-title', '.nav-folder-title',
  '.workspace-tab-header', '.view-header-title', '.view-header-breadcrumb', '.status-bar-item',
  '.dropdown', '.menu-item', '.metadata-property-icon', '.metadata-property-key',
  '.multi-select-pill', '.tag', '.suggestion-item', '.side-dock-ribbon-action',
  '.workspace-drawer-vault-switcher', '.cm-line', '.markdown-preview-view p', 'li'
].join(',');

module.exports = class MinimalYouMotion extends Plugin {
  onload() {
    this.source = null;
    const watched = new WeakSet();

    const remember = (evt) => {
      const target = evt.target instanceof Element ? evt.target : null;
      if (!target) return;
      const el = target.closest(SOURCE);
      let rect, radius = 10;
      if (el && !el.matches('.cm-line, .markdown-preview-view p, li')) {
        rect = el.getBoundingClientRect();
        radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 8;
        // very wide rows (file list, editor lines): start from the cursor instead
        if (rect.width > 360) rect = null;
      }
      if (!rect && 'clientX' in evt) {
        rect = new DOMRect(evt.clientX - 14, evt.clientY - 14, 28, 28);
        radius = 14;
      }
      if (rect) this.source = { rect, radius, time: performance.now() };
    };

    const morph = (menu) => {
      const src = this.source;
      if (!src || performance.now() - src.time > 1500) return;
      this.source = null;
      const m = menu.getBoundingClientRect();
      if (!m.width || !m.height) return;
      const b = src.rect;
      const w = Math.min(b.width, m.width);
      const h = Math.min(b.height, m.height);
      const fromLeft = b.left + b.width / 2 <= m.left + m.width / 2;
      const fromTop = b.top + b.height / 2 <= m.top + m.height / 2;
      const il = fromLeft ? 0 : m.width - w;
      const it = fromTop ? 0 : m.height - h;
      const bx = fromLeft ? b.left : b.right - w;
      const by = fromTop ? b.top : b.bottom - h;
      const s = menu.style;
      s.setProperty('--you-tx', `${bx - (m.left + il)}px`);
      s.setProperty('--you-ty', `${by - (m.top + it)}px`);
      s.setProperty('--you-il', `${il}px`);
      s.setProperty('--you-it', `${it}px`);
      s.setProperty('--you-ir', `${m.width - w - il}px`);
      s.setProperty('--you-ib', `${m.height - h - it}px`);
      s.setProperty('--you-r', `${Math.min(src.radius, h / 2)}px`);
      s.setProperty('--you-ox', fromLeft ? 'left' : 'right');
      s.setProperty('--you-oy', fromTop ? 'top' : 'bottom');
      let i = 0;
      menu.querySelectorAll('.menu-item, .menu-separator').forEach((item) => {
        item.style.setProperty('--you-i', String(fromTop ? i++ : 0));
      });
      if (!fromTop) {
        const items = [...menu.querySelectorAll('.menu-item, .menu-separator')].reverse();
        items.forEach((item, n) => item.style.setProperty('--you-i', String(n)));
      }
      menu.classList.add('you-morph');
      let timer = 0;
      const finish = () => {
        clearTimeout(timer);
        // mark as done first, so the theme's default pop-in doesn't restart
        menu.classList.add('you-morphed');
        menu.classList.remove('you-morph');
        menu.removeEventListener('animationend', done);
      };
      const done = (e) => { if (e.target === menu) finish(); };
      menu.addEventListener('animationend', done);
      // safety net: never leave the menu non-interactive
      const dur = parseFloat(getComputedStyle(menu).animationDuration) || 0.34;
      timer = setTimeout(finish, dur * 1000 + 150);
    };

    /* ---- Sliding "selected" indicator --------------------------------
       When the selected item in a list changes, the highlight (drawn by
       the theme as a pseudo-element) flies from the old item to the new
       one and stretches along the way. */
    const GROUPS = [
      { key: 'tree-item-self', item: '.tree-item-self', cls: 'is-active', group: '.nav-files-container, .workspace-leaf-content', pseudo: '::after', axis: 'y' },
      { key: 'workspace-tab-header', item: '.mod-root .workspace-tab-header', cls: 'is-active', group: '.workspace-tab-header-container', pseudo: '::before', axis: 'x', target: '.workspace-tab-header-inner' },
      { key: 'vertical-tab-nav-item', item: '.vertical-tab-nav-item', cls: 'is-active', group: '.vertical-tab-header', pseudo: '::before', axis: 'y' },
      { key: 'menu-item', item: '.menu-item', cls: 'selected', group: '.menu', pseudo: '::before', axis: 'y' },
      { key: 'suggestion-item', item: '.suggestion-item', cls: 'is-selected', group: '.suggestion-container, .prompt-results, .suggestion', pseudo: '::before', axis: 'y' },
    ];
    const lastLeft = new WeakMap(); // group element -> { rect, time }

    const motion = (doc) => {
      const v = parseFloat(getComputedStyle(doc.body).getPropertyValue('--you-motion'));
      return Number.isFinite(v) ? v : 1;
    };

    const slide = (spec, el, from) => {
      const target = spec.target ? el.querySelector(spec.target) : el;
      if (!target || !from) return;
      const to = target.getBoundingClientRect();
      if (!to.width || !to.height) return;
      const k = motion(el.ownerDocument);
      if (k < 0.05) return;
      const dx = (from.left + from.width / 2) - (to.left + to.width / 2);
      const dy = (from.top + from.height / 2) - (to.top + to.height / 2);
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      if (Math.abs(dx) > 1600 || Math.abs(dy) > 1600) return;
      const sx = from.width / to.width;
      const sy = from.height / to.height;
      const dist = spec.axis === 'y' ? Math.abs(dy) / to.height : Math.abs(dx) / to.width;
      const stretch = 1 + Math.min(dist, 6) * (spec.axis === 'y' ? 0.28 : 0.22);
      const midX = (sx + 1) / 2 * (spec.axis === 'x' ? stretch : 1);
      const midY = (sy + 1) / 2 * (spec.axis === 'y' ? stretch : 0.92);
      try {
        target.animate([
          { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
          { offset: 0.42, transform: `translate(${dx * 0.42}px, ${dy * 0.42}px) scale(${midX}, ${midY})` },
          { transform: 'translate(0, 0) scale(1, 1)' },
        ], {
          duration: (240 + Math.min(dist, 6) * 14) * k,
          easing: 'cubic-bezier(0.2, 0, 0, 1)',
          pseudoElement: spec.pseudo,
        });
      } catch (e) { /* pseudoElement animations unsupported: no-op */ }
    };

    const onClassChange = (records) => {
      const left = new Map();
      const arrived = [];
      for (const r of records) {
        const t = r.target;
        const cn = typeof t.className === 'string' ? t.className : '';
        const old = r.oldValue || '';
        for (const spec of GROUPS) {
          if (!cn.includes(spec.key) && !old.includes(spec.key)) continue;
          if (!t.matches(spec.item)) continue;
          const had = old.split(/\s+/).includes(spec.cls);
          const has = t.classList.contains(spec.cls);
          if (had === has) continue;
          const group = t.closest(spec.group);
          if (!group) continue;
          if (had) {
            const src = spec.target ? t.querySelector(spec.target) : t;
            const rect = src && src.getBoundingClientRect();
            if (rect && rect.width) {
              left.set(group, rect);
              lastLeft.set(group, { rect, time: performance.now() });
            }
          } else {
            arrived.push({ spec, el: t, group });
          }
        }
      }
      for (const a of arrived) {
        let from = left.get(a.group);
        if (!from) {
          const recent = lastLeft.get(a.group);
          if (recent && performance.now() - recent.time < 300) from = recent.rect;
        }
        slide(a.spec, a.el, from);
      }
    };

    const watch = (win) => {
      const doc = win.document;
      if (watched.has(doc)) return;
      watched.add(doc);
      const opts = { capture: true, passive: true };
      doc.addEventListener('pointerdown', remember, opts);
      doc.addEventListener('contextmenu', remember, opts);
      const observer = new win.MutationObserver((records) => {
        for (const r of records) {
          r.addedNodes.forEach((node) => {
            if (node instanceof win.HTMLElement && node.classList.contains('menu')) morph(node);
          });
        }
      });
      observer.observe(doc.body, { childList: true });
      const classObserver = new win.MutationObserver(onClassChange);
      classObserver.observe(doc.body, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
      doc.body.classList.add('you-motion-plugin');
      this.register(() => {
        classObserver.disconnect();
        doc.body.classList.remove('you-motion-plugin');
        doc.removeEventListener('pointerdown', remember, opts);
        doc.removeEventListener('contextmenu', remember, opts);
        observer.disconnect();
      });
    };

    watch(window);
    this.registerEvent(this.app.workspace.on('window-open', (_ws, win) => watch(win)));

    // Settings can open in its own window: hook it when it opens
    const setting = this.app.setting;
    if (setting && typeof setting.open === 'function') {
      const original = setting.open;
      const plugin = this;
      setting.open = function (...args) {
        const result = original.apply(this, args);
        try {
          const win = setting.containerEl && setting.containerEl.ownerDocument.defaultView;
          if (win) watch(win);
        } catch (e) { /* ignore */ }
        return result;
      };
      this.register(() => { setting.open = original; });
    }
  }
};
