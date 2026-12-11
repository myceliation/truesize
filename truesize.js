/* True-size mode: drag countries and subdivisions across a Mercator map. */
TS.size = (function () {
  const PAL = ['#d94841', '#2f7fd1', '#2e9e5b', '#e0a526', '#8e5bd0', '#e07b39', '#1aa5a5', '#c4468d'];
  const shapes = [];
  const view = { lon: 10, lat: 30, z: 1 };
  let W = 0, H = 0, dpr = 1, cv, ctx, countries, cfc, aIndex = [], aById = {}, cById = {};
  const aCache = {};
  const grat = d3.geoGraticule().step([30, 30])();
  let ready = false, raf = 0, hashTimer = 0, colorN = 0;
  const $ = id => document.getElementById(id);

  function baseK() { return W / (2 * Math.PI); }
  function proj() {
    return d3.geoMercator().scale(baseK() * view.z).rotate([-view.lon, 0]).center([0, view.lat]).translate([W / 2, H / 2]);
  }
  function anchor(g) {
    let best = g, ba = -1;
    if (g.type === 'MultiPolygon') for (const c of g.coordinates) {
      const poly = { type: 'Polygon', coordinates: c }, a = d3.geoArea(poly);
      if (a > ba) { ba = a; best = poly; }
    }
    return d3.geoCentroid(best);
  }
  function rots(s) {
    return { r0: d3.geoRotation([-s.home[0], -s.home[1]]), r1: d3.geoRotation([-s.pos[0], -s.pos[1]]) };
  }
  // Wrap a projection so that the shape is first moved from its home to its position on the sphere.
  function shapeProj(s, p) {
    const { r0, r1 } = rots(s);
    return {
      stream(out) {
        const t = p.stream(out);
        return {
          point(x, y) { const q = r1.invert(r0([x, y])); t.point(q[0], q[1]); },
          lineStart() { t.lineStart(); }, lineEnd() { t.lineEnd(); },
          polygonStart() { t.polygonStart(); }, polygonEnd() { t.polygonEnd(); },
          sphere() { t.sphere(); }
        };
      }
    };
  }
  function contains(s, lonlat) {
    const { r0, r1 } = rots(s);
    return d3.geoContains(s.f, r0.invert(r1(lonlat)));
  }

  function resize() {
    const r = cv.parentNode.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    W = Math.max(200, Math.round(r.width)); H = Math.max(200, Math.round(r.height));
    cv.width = W * dpr; cv.height = H * dpr;
    clampView(); draw();
  }
  function clampView() {
    view.z = Math.min(600, Math.max(1, view.z));
    view.lat = Math.max(-80, Math.min(82, view.lat));
    view.lon = ((view.lon + 540) % 360) - 180;
  }
  function schedule() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); }

  function draw() {
    if (!ready || !W) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#dbe7ee'; ctx.fillRect(0, 0, W, H);
    const p = proj(), path = d3.geoPath(p, ctx);
    ctx.beginPath(); path(grat); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); path(cfc); ctx.fillStyle = '#f3eedd'; ctx.fill();
    ctx.strokeStyle = '#b7ad93'; ctx.lineWidth = .6; ctx.stroke();
    for (const s of shapes) {
      if (!s.vis) continue;
      ctx.beginPath(); d3.geoPath(shapeProj(s, p), ctx)(s.f);
      ctx.globalAlpha = s.op; ctx.fillStyle = s.color; ctx.fill();
      ctx.globalAlpha = Math.min(1, s.op + .35); ctx.strokeStyle = shade(s.color); ctx.lineWidth = 1.5; ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    for (const s of shapes) {
      if (!s.vis) continue;
      const q = p(s.pos); if (!q) continue;
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.strokeText(s.name, q[0], q[1]);
      ctx.fillStyle = '#111'; ctx.fillText(s.name, q[0], q[1]);
    }
  }
  function shade(c) { const k = d3.color(c); return k ? k.darker(1).formatHex() : '#000'; }

  /* ---- shapes ---- */
  async function loadAdmin(c) {
    if (!aCache[c]) aCache[c] = TS.getJSON('data/admin1/' + c + '.json');
    return aCache[c];
  }
  async function addShape(id, o) {
    o = o || {};
    if (shapes.some(s => s.id === id)) { setStatus('Already on the map.'); return null; }
    let feat, name, sub = '', area;
    if (cById[id]) { feat = cById[id]; name = feat.properties.name; area = feat.properties.area; }
    else if (aById[id]) {
      const a = aById[id], fc = await loadAdmin(a[2]);
      feat = fc.features.find(f => f.properties.id === id); if (!feat) return null;
      name = a[1]; sub = a[3]; area = feat.properties.area;
    } else return null;
    const home = anchor(feat.geometry);
    const s = {
      id, name, sub, area, f: { type: 'Feature', properties: {}, geometry: feat.geometry }, home,
      pos: o.pos || home.slice(), color: o.color || PAL[colorN++ % PAL.length], op: o.op == null ? .6 : o.op, checked: false, vis: true
    };
    shapes.push(s); renderList(); schedule(); save();
    return s;
  }
  function removeShape(s) { shapes.splice(shapes.indexOf(s), 1); renderList(); schedule(); save(); }

  function renderList() {
    const ul = $('list'); ul.textContent = '';
    $('empty').hidden = shapes.length > 0;
    const max = Math.max(1, ...shapes.map(s => s.area));
    for (const s of shapes) {
      const li = document.createElement('li');
      const cb = Object.assign(document.createElement('input'), { type: 'checkbox', checked: s.checked, title: 'Move together' });
      cb.setAttribute('aria-label', 'Move ' + s.name + ' together with other ticked shapes');
      cb.onchange = () => { s.checked = cb.checked; };
      const col = Object.assign(document.createElement('input'), { type: 'color', value: d3.color(s.color).formatHex() });
      col.setAttribute('aria-label', 'Colour of ' + s.name);
      col.oninput = () => { s.color = col.value; schedule(); save(); };
      const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = s.name;
      if (s.sub) { const sm = document.createElement('small'); sm.textContent = s.sub; nm.appendChild(sm); }
      const rm = Object.assign(document.createElement('button'), { type: 'button', textContent: '×', title: 'Remove' });
      rm.setAttribute('aria-label', 'Remove ' + s.name); rm.onclick = () => removeShape(s);
      const ar = document.createElement('div'); ar.className = 'ar';
      ar.textContent = TS.fmt(s.area) + ' km², ' + (s.area / max * 100 >= 10 ? Math.round(s.area / max * 100) : (s.area / max * 100).toFixed(1)) + '% of the largest';
      const ctl = document.createElement('div'); ctl.className = 'ctl';
      const lab = document.createElement('span'); lab.textContent = 'Opacity';
      const rg = Object.assign(document.createElement('input'), { type: 'range', min: 0.1, max: 1, step: 0.05, value: s.op });
      rg.setAttribute('aria-label', 'Opacity of ' + s.name);
      rg.oninput = () => { s.op = +rg.value; schedule(); save(); };
      const home = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Home' });
      home.title = 'Move back to its real place'; home.onclick = () => { s.pos = s.home.slice(); schedule(); save(); };
      const eye = Object.assign(document.createElement('button'), { type: 'button', textContent: s.vis ? 'Hide' : 'Show' });
      eye.onclick = () => { s.vis = !s.vis; eye.textContent = s.vis ? 'Hide' : 'Show'; schedule(); };
      ctl.append(lab, rg, home, eye);
      li.append(cb, col, nm, rm, ar, ctl); ul.appendChild(li);
    }
  }

  /* ---- search ---- */
  let hits = [], selIx = 0;
  function search(qs) {
    const q = TS.norm(qs.trim()); if (!q) return [];
    const out = [];
    for (const f of countries.features) { const n = TS.norm(f.properties.name); const i = n.indexOf(q); if (i >= 0) out.push({ id: f.properties.id, name: f.properties.name, sub: 'country', r: (i ? 2 : 0) }); }
    for (const a of aIndex) {
      const n = TS.norm(a[1]); const i = n.indexOf(q);
      if (i >= 0) out.push({ id: a[0], name: a[1], sub: a[3], r: (i ? 3 : 1) });
      else if (q.length > 2 && TS.norm(a[3]).startsWith(q) && out.length < 400) out.push({ id: a[0], name: a[1], sub: a[3], r: 6 });
    }
    out.sort((x, y) => x.r - y.r || x.name.length - y.name.length);
    return out.slice(0, 14);
  }
  function showResults() {
    const ul = $('results'); ul.textContent = '';
    hits = search($('q').value); selIx = 0;
    ul.hidden = hits.length === 0;
    hits.forEach((h, i) => {
      const li = document.createElement('li'); li.setAttribute('role', 'option');
      li.textContent = h.name + ' '; const sp = document.createElement('span'); sp.textContent = h.sub; li.appendChild(sp);
      if (i === 0) li.className = 'sel';
      li.onmousedown = e => { e.preventDefault(); pick(h); };
      ul.appendChild(li);
    });
  }
  async function pick(h) {
    $('results').hidden = true; $('q').value = '';
    const s = await addShape(h.id); if (s) setStatus('Added ' + s.name + '. Drag it across the map.');
  }
  function setStatus(t) { $('status').textContent = t; }

  /* ---- pointer handling ---- */
  const ptrs = new Map();
  let drag = null, pan = null, pinch = null, moved = 0, down = null;
  function ev(e) { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function hitShape(pt) {
    const p = proj(), ll = p.invert(pt); if (!ll) return null;
    for (let i = shapes.length - 1; i >= 0; i--) if (shapes[i].vis && contains(shapes[i], ll)) return shapes[i];
    return null;
  }
  function onDown(e) {
    cv.setPointerCapture(e.pointerId);
    const pt = ev(e); ptrs.set(e.pointerId, pt);
    if (ptrs.size === 1) {
      moved = 0; down = pt; const s = hitShape(pt);
      if (s) {
        const p = proj(), a = p(s.pos);
        shapes.splice(shapes.indexOf(s), 1); shapes.push(s);
        drag = { s, off: [pt[0] - a[0], pt[1] - a[1]], last: pt };
        cv.style.cursor = 'grabbing';
      } else { pan = { last: pt }; cv.style.cursor = 'grabbing'; }
    } else if (ptrs.size === 2) {
      drag = null; pan = null;
      const [a, b] = [...ptrs.values()];
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
    }
  }
  function moveShape(s, target) {
    const ll = proj().invert(target); if (!ll) return;
    s.pos = [ll[0], Math.max(-82, Math.min(82, ll[1]))];
  }
  function onMove(e) {
    if (!ptrs.has(e.pointerId)) {
      if (e.pointerType === 'mouse') cv.style.cursor = hitShape(ev(e)) ? 'move' : 'grab';
      return;
    }
    const pt = ev(e); ptrs.set(e.pointerId, pt);
    if (down) moved = Math.max(moved, Math.hypot(pt[0] - down[0], pt[1] - down[1]));
    if (pinch && ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      zoomAt(m, d / pinch.d); panBy(m[0] - pinch.m[0], m[1] - pinch.m[1]);
      pinch = { d, m }; schedule(); return;
    }
    if (drag) {
      const s = drag.s, p = proj(), before = p(s.pos);
      moveShape(s, [pt[0] - drag.off[0], pt[1] - drag.off[1]]);
      const after = p(s.pos);
      if (s.checked && before && after) {
        const dx = after[0] - before[0], dy = after[1] - before[1];
        for (const o of shapes) if (o !== s && o.checked) { const q = p(o.pos); if (q) moveShape(o, [q[0] + dx, q[1] + dy]); }
      }
      schedule();
    } else if (pan) {
      panBy(pt[0] - pan.last[0], pt[1] - pan.last[1]); pan.last = pt; schedule();
    }
  }
  function onUp(e) {
    const wasTap = moved < 6 && ptrs.size === 1 && !drag;
    const pt = ev(e);
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (ptrs.size === 0) {
      if (wasTap) tapCountry(pt);
      if (drag) save();
      drag = null; pan = null; down = null; cv.style.cursor = 'grab'; save();
    } else if (ptrs.size === 1) { pan = { last: [...ptrs.values()][0] }; }
  }
  function tapCountry(pt) {
    const ll = proj().invert(pt); if (!ll) return;
    const f = countries.features.find(c => d3.geoContains(c, ll));
    if (f) addShape(f.properties.id).then(s => { if (s) setStatus('Added ' + s.name + '.'); });
  }
  function panBy(dx, dy) {
    const k = baseK() * view.z;
    view.lon -= dx / k * 180 / Math.PI;
    const y = Math.log(Math.tan(Math.PI / 4 + view.lat * Math.PI / 360)) + dy / k;
    view.lat = (2 * Math.atan(Math.exp(y)) - Math.PI / 2) * 180 / Math.PI;
    clampView();
  }
  function zoomAt(pt, factor) {
    const p = proj(), ll = p.invert(pt);
    view.z *= factor; clampView();
    const q = proj()(ll);
    if (q) panBy(pt[0] - q[0], pt[1] - q[1]);
  }

  /* ---- layout helpers ---- */
  function lineUp() {
    if (!shapes.length) return;
    const info = shapes.map(s => {
      const r0 = d3.geoRotation([-s.home[0], -s.home[1]]); let mn = 1e9, mx = -1e9;
      d3.geoStream(s.f, { point(x, y) { const q = r0([x, y]); if (q[0] < mn) mn = q[0]; if (q[0] > mx) mx = q[0]; }, lineStart() {}, lineEnd() {}, polygonStart() {}, polygonEnd() {}, sphere() {} });
      if (mx - mn > 200) { mn = -15; mx = 15; }
      return { s, mn, mx };
    });
    const gap = 3, total = info.reduce((t, i) => t + (i.mx - i.mn) + gap, -gap);
    let cur = -total / 2;
    for (const i of info) { i.s.pos = [cur - i.mn, 0]; cur += (i.mx - i.mn) + gap; }
    view.lon = 0; view.lat = 0; view.z = Math.max(1, Math.min(40, 330 / (total + 10))); clampView();
    setStatus('Shapes lined up on the equator, where Mercator is closest to true scale.');
    schedule(); save();
  }
  function reset() {
    shapes.length = 0; colorN = 0; view.lon = 10; view.lat = 30; view.z = 1;
    renderList(); setStatus('Cleared.'); schedule(); save();
  }

  /* ---- hash ---- */
  function serialize() {
    const q = new URLSearchParams();
    if (shapes.length) q.set('s', shapes.map(s => [s.id, s.pos[0].toFixed(2), s.pos[1].toFixed(2), d3.color(s.color).formatHex().slice(1), s.op.toFixed(2)].join('~')).join(','));
    q.set('v', [view.lon.toFixed(1), view.lat.toFixed(1), view.z.toFixed(2)].join('~'));
    return q.toString().replace(/%7E/gi, '~').replace(/%2C/gi, ',');
  }
  function save() { clearTimeout(hashTimer); hashTimer = setTimeout(() => { if (TS.mode === 'size') TS.setHash('size', serialize()); }, 250); }
  async function load(qs) {
    const q = new URLSearchParams(qs || '');
    const v = (q.get('v') || '').split('~').map(Number);
    if (v.length === 3 && v.every(isFinite)) { view.lon = v[0]; view.lat = v[1]; view.z = v[2]; clampView(); }
    const s = q.get('s');
    if (s !== null) {
      shapes.length = 0; colorN = 0;
      for (const part of s.split(',')) {
        const [id, lo, la, col, op] = part.split('~');
        if (!id) continue;
        const sh = await addShape(id, { color: col && /^[0-9a-f]{6}$/i.test(col) ? '#' + col : undefined, op: op ? Math.min(1, Math.max(.1, +op)) : undefined });
        if (sh && isFinite(+lo) && isFinite(+la)) sh.pos = [+lo, Math.max(-82, Math.min(82, +la))];
      }
    }
    renderList(); schedule();
  }

  async function init() {
    cv = $('map'); ctx = cv.getContext('2d');
    [countries, aIndex] = await Promise.all([TS.getJSON('data/countries.json'), TS.getJSON('data/admin1-index.json')]);
    countries.features.forEach(f => { cById[f.properties.id] = f; });
    aIndex.forEach(a => { aById[a[0]] = a; });
    cfc = countries; ready = true;
    cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp);
    cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(ev(e), Math.exp(-e.deltaY * 0.0015)); schedule(); save(); }, { passive: false });
    new ResizeObserver(resize).observe(cv.parentNode);
    const q = $('q');
    q.addEventListener('input', showResults); q.addEventListener('focus', showResults);
    q.addEventListener('blur', () => setTimeout(() => { $('results').hidden = true; }, 150));
    q.addEventListener('keydown', e => {
      const items = $('results').children;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); if (!items.length) return;
        items[selIx].className = ''; selIx = (selIx + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length; items[selIx].className = 'sel';
      } else if (e.key === 'Enter' && hits[selIx]) { e.preventDefault(); pick(hits[selIx]); }
      else if (e.key === 'Escape') $('results').hidden = true;
    });
    $('lineup').onclick = lineUp; $('reset').onclick = reset;
    $('copy').onclick = () => { TS.setHash('size', serialize()); TS.copyText(location.href).then(() => setStatus('Link copied. It holds the current layout.')); };
    resize();
  }
  return { init, load, serialize, resize: () => { if (ready) resize(); }, ready: () => ready };
})();
