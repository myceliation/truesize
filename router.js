/* Hash router: #size?... and #compare?... */
(function () {
  const sec = { size: document.getElementById('size'), compare: document.getElementById('compare') };
  const inited = {};
  async function route() {
    const h = location.hash.slice(1), [m0, qs] = h.split(/\?(.*)/s);
    const mode = m0 === 'compare' ? 'compare' : 'size';
    const same = TS.mode === mode && ('#' + h) === TS.lastHash;
    if (same) return;
    TS.mode = mode;
    for (const k in sec) { sec[k].hidden = k !== mode; document.getElementById('nav-' + k).classList.toggle('on', k === mode); }
    document.title = (mode === 'size' ? 'True size' : 'Projection comparator') + ' | True size and map projections';
    const mod = mode === 'size' ? TS.size : TS.cmp;
    try {
      if (!inited[mode]) { inited[mode] = true; await mod.init(); await mod.load(qs); }
      else if (qs) await mod.load(qs);
      if (mode === 'size') TS.size.resize(); else TS.cmp.show();
      TS.setHash(mode, mod.serialize());
    } catch (e) { console.error(e); const p = document.createElement('p'); p.textContent = 'The map data did not load. Reload the page to try again.'; sec[mode].prepend(p); }
  }
  window.addEventListener('hashchange', () => { if (location.hash !== TS.lastHash) route(); });
  route();
})();
