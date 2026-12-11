/* Projection comparator mode. */
TS.cmp = (function () {
  const ext = (a, b) => d3.geoGraticule().extent([a, b]).outline();
  const B = { conf: 'Keeps angles', area: 'Keeps areas', dist: 'Keeps some distances', gc: 'Great circles are straight' };
  const L = [
    ['mercator', 'Mercator', () => d3.geoMercator(), ext([-180, -85], [180, 85]), ['conf'], 'Keeps angles and the shape of small areas, so a compass bearing is a straight line. Area grows toward the poles: Greenland looks as big as Africa. The poles cannot be shown, so the map stops near 85°.'],
    ['transverse', 'Transverse Mercator', () => d3.geoTransverseMercator(), ext([-85, -89.9], [85, 89.9]), ['conf'], 'Mercator turned a quarter turn. Keeps angles. Distortion is small near the central meridian, so national grids and the UTM system use it.'],
    ['equirect', 'Equirectangular', () => d3.geoEquirectangular(), null, ['dist'], 'Longitude and latitude are plain x and y. Distances along meridians and along the equator are true. Shapes and areas stretch away from the equator.'],
    ['miller', 'Miller', () => d3.geoMiller(), ext([-180, -85], [180, 85]), [], 'A Mercator squeezed a little so the poles fit. Looks like Mercator with less area distortion. It keeps no angles or areas exactly.'],
    ['gallpeters', 'Gall–Peters', () => d3.geoCylindricalEqualArea().parallel(45), null, ['area'], 'Keeps areas. Shapes are tall near the equator and wide near the poles. Standard parallels at 45°.'],
    ['behrmann', 'Behrmann', () => d3.geoCylindricalEqualArea().parallel(30), null, ['area'], 'Keeps areas. Standard parallels at 30° give less shape distortion in the tropics than Gall–Peters.'],
    ['equalearth', 'Equal Earth', () => d3.geoEqualEarth(), null, ['area'], 'Keeps areas. Published in 2018 as a more natural-looking equal-area world map. Shapes bend but stay recognisable.'],
    ['naturalearth', 'Natural Earth', () => d3.geoNaturalEarth1(), null, [], 'A compromise projection. It keeps nothing exactly and looks balanced. The poles are lines.'],
    ['robinson', 'Robinson', () => d3.geoRobinson(), null, [], 'A compromise projection. National Geographic used it from 1988 to 1998. Distortion is low in the middle and grows toward the poles.'],
    ['winkel3', 'Winkel tripel', () => d3.geoWinkel3(), null, [], 'A compromise: the average of the equirectangular and Aitoff projections. National Geographic has used it for world maps since 1998.'],
    ['mollweide', 'Mollweide', () => d3.geoMollweide(), null, ['area'], 'Keeps areas. The world is an ellipse twice as wide as it is tall. Shapes squash near the edges.'],
    ['eckert4', 'Eckert IV', () => d3.geoEckert4(), null, ['area'], 'Keeps areas. The parallels are straight lines, and the poles are lines half as long as the equator.'],
    ['sinusoidal', 'Sinusoidal', () => d3.geoSinusoidal(), null, ['area', 'dist'], 'Keeps areas and distances along every parallel. Shapes shear badly near the edges.'],
    ['goode', 'Goode homolosine', () => d3.geoInterruptedHomolosine(), null, ['area'], 'Keeps areas. The map is cut through the oceans so the land stays closer to its true shape. Routes across the oceans are hard to follow.'],
    ['vandergrinten', 'Van der Grinten', () => d3.geoVanDerGrinten(), null, [], 'A compromise that fits the whole world in a circle. It keeps nothing exactly, and area grows toward the poles.'],
    ['aitoff', 'Aitoff', () => d3.geoAitoff(), null, [], 'A compromise projection shaped like an ellipse. It keeps nothing exactly.'],
    ['hammer', 'Hammer', () => d3.geoHammer(), null, ['area'], 'Keeps areas. An equal-area relative of the Aitoff projection, also in an ellipse.'],
    ['ortho', 'Orthographic', () => d3.geoOrthographic(), null, [], 'The Earth as seen from far away. Only one hemisphere shows. Shapes and areas squash toward the edge.'],
    ['stereo', 'Stereographic', () => d3.geoStereographic().clipAngle(110), null, ['conf'], 'Keeps angles, and circles on the globe stay circles. Used for polar maps. Area grows fast away from the centre.'],
    ['laea', 'Azimuthal equal-area', () => d3.geoAzimuthalEqualArea(), null, ['area'], 'Keeps areas. Directions from the centre are true. Used for Europe-wide statistical maps.'],
    ['azeq', 'Azimuthal equidistant', () => d3.geoAzimuthalEquidistant(), null, ['dist'], 'Distances and directions from the centre are true. The United Nations emblem uses it. Rotate the map to put your own city at the centre.'],
    ['gnomonic', 'Gnomonic', () => d3.geoGnomonic(), null, ['gc'], 'Every great circle is a straight line, so a straight line is the shortest route. Shows less than a hemisphere, and distortion grows fast.'],
    ['lcc', 'Lambert conformal conic', () => d3.geoConicConformal().parallels([20, 50]), ext([-180, -60], [180, 85]), ['conf'], 'A cone that keeps angles. Used for aviation charts and for regions in the middle latitudes. Standard parallels at 20° and 50°. Cut at 60°S here.'],
    ['albers', 'Albers equal-area conic', () => d3.geoConicEqualArea().parallels([20, 50]), ext([-180, -60], [180, 85]), ['area'], 'A cone that keeps areas. Used for maps of the United States. Standard parallels at 20° and 50°. Cut at 60°S here.'],
    ['conicEq', 'Equidistant conic', () => d3.geoConicEquidistant().parallels([20, 50]), ext([-180, -60], [180, 85]), ['dist'], 'A cone that keeps distances along the meridians. Cut at 60°S here.']
  ];
  const byKey = {}; L.forEach(l => { byKey[l[0]] = l; });
  const DEF = ['mercator', 'equalearth', 'ortho', 'winkel3'];
  const st = { n: 2, keys: DEF.slice(), rot: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], tissot: true, linked: true, grat: true };
  let panels = [], land110, land50, ready = false, raf = 0, hashTimer = 0, dragging = false;
  const sphere = { type: 'Sphere' };
  const tissotG = (() => {
    const c = [];
    for (let lat = -75; lat <= 75; lat += 30) for (let lon = -180; lon < 180; lon += 30) c.push(d3.geoCircle().center([lon, lat]).radius(4.5).precision(3)());
    return { type: 'GeometryCollection', geometries: c };
  })();
  const gr = d3.geoGraticule10();
  const $ = id => document.getElementById(id);

  function build() {
    const host = $('panels'); host.textContent = ''; host.className = 'n' + st.n; panels = [];
    for (let i = 0; i < st.n; i++) {
      const el = document.createElement('div'); el.className = 'panel';
      const sel = document.createElement('select'); sel.setAttribute('aria-label', 'Projection ' + (i + 1));
      for (const l of L) sel.add(new Option(l[1], l[0]));
      sel.value = st.keys[i];
      const cv = document.createElement('canvas');
      const bd = document.createElement('div'); bd.className = 'badges';
      const note = document.createElement('p');
      el.append(sel, cv, bd, note); host.appendChild(el);
      const P = { i, el, sel, cv, bd, note, ctx: cv.getContext('2d'), p: null, outline: null, w: 0, h: 0 };
      sel.onchange = () => { st.keys[i] = sel.value; setup(P); draw(P); save(); };
      cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); P.last = [e.clientX, e.clientY]; dragging = true; cv.style.cursor = 'grabbing'; });
      cv.addEventListener('pointermove', e => {
        if (!P.last) return;
        const dx = e.clientX - P.last[0], dy = e.clientY - P.last[1]; P.last = [e.clientX, e.clientY];
        const s = 0.4, targets = st.linked ? [0, 1, 2, 3] : [i];
        for (const t of targets) { const r = st.rot[t]; r[0] = ((r[0] + dx * s + 540) % 360) - 180; r[1] = Math.max(-90, Math.min(90, r[1] - dy * s)); }
        schedule();
      });
      const end = () => { P.last = null; dragging = false; cv.style.cursor = 'grab'; schedule(); save(); };
      cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
      panels.push(P); setup(P);
    }
    schedule();
  }
  function setup(P) {
    const l = byKey[st.keys[P.i]];
    P.sel.value = l[0];
    P.bd.textContent = '';
    for (const b of l[4]) { const s = document.createElement('span'); s.textContent = B[b]; P.bd.appendChild(s); }
    if (!l[4].length) { const s = document.createElement('span'); s.textContent = 'Compromise'; P.bd.appendChild(s); }
    P.note.textContent = l[5];
    P.p = l[2](); P.outline = l[3] || sphere; P.w = 0; // refit on next draw
  }
  function fit(P) {
    const r = P.cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    P.w = Math.max(100, Math.round(r.width)); P.h = Math.max(60, Math.round(r.width * 10 / 16));
    P.cv.width = P.w * dpr; P.cv.height = P.h * dpr; P.dpr = dpr;
    P.p.rotate([0, 0, 0]).fitExtent([[6, 6], [P.w - 6, P.h - 6]], P.outline);
  }
  function schedule() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; panels.forEach(draw); }); }
  function draw(P) {
    if (!ready || !P.p) return;
    const r = P.cv.getBoundingClientRect();
    if (!P.w || Math.abs(Math.round(r.width) - P.w) > 1) fit(P);
    const c = P.ctx, rot = st.linked ? st.rot[0] : st.rot[P.i];
    P.p.rotate(rot);
    c.setTransform(P.dpr, 0, 0, P.dpr, 0, 0); c.clearRect(0, 0, P.w, P.h);
    const path = d3.geoPath(P.p, c);
    c.beginPath(); path(P.outline); c.fillStyle = '#dbe7ee'; c.fill();
    c.save(); c.beginPath(); path(P.outline); c.clip();
    if (st.grat) { c.beginPath(); path(gr); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = .7; c.stroke(); }
    c.beginPath(); path(dragging ? land110 : land50); c.fillStyle = '#e9e1c8'; c.fill(); c.strokeStyle = '#9d9373'; c.lineWidth = .5; c.stroke();
    if (st.tissot) { c.beginPath(); path(tissotG); c.fillStyle = 'rgba(200,30,30,.45)'; c.fill(); c.strokeStyle = 'rgba(140,10,10,.8)'; c.lineWidth = .6; c.stroke(); }
    c.restore();
    c.beginPath(); path(P.outline); c.strokeStyle = '#1b1a17'; c.lineWidth = 1; c.stroke();
  }

  function serialize() {
    const q = new URLSearchParams();
    q.set('n', st.n); q.set('p', st.keys.slice(0, st.n).join(','));
    q.set('r', st.rot[0].map(x => x.toFixed(0)).join('~'));
    q.set('t', st.tissot ? 1 : 0); q.set('l', st.linked ? 1 : 0); q.set('g', st.grat ? 1 : 0);
    return q.toString().replace(/%7E/gi, '~').replace(/%2C/gi, ',');
  }
  function save() { clearTimeout(hashTimer); hashTimer = setTimeout(() => { if (TS.mode === 'compare') TS.setHash('compare', serialize()); }, 250); }
  function sync() {
    $('cn').value = st.n; $('tissot').checked = st.tissot; $('linked').checked = st.linked; $('grat').checked = st.grat;
  }
  function load(qs) {
    const q = new URLSearchParams(qs || '');
    if (q.get('n') && [1, 2, 4].includes(+q.get('n'))) st.n = +q.get('n');
    if (q.get('p')) q.get('p').split(',').forEach((k, i) => { if (byKey[k] && i < 4) st.keys[i] = k; });
    if (q.get('r')) { const r = q.get('r').split('~').map(Number); if (r.length === 3 && r.every(isFinite)) st.rot = st.rot.map(() => r.slice()); }
    if (q.get('t') !== null) st.tissot = q.get('t') !== '0';
    if (q.get('l') !== null) st.linked = q.get('l') !== '0';
    if (q.get('g') !== null) st.grat = q.get('g') !== '0';
    sync(); if (ready) build();
  }
  async function init() {
    [land110, land50] = await Promise.all([TS.getJSON('data/land110.json'), TS.getJSON('data/land50.json')]);
    ready = true;
    $('cn').onchange = e => { st.n = +e.target.value; build(); save(); };
    $('tissot').onchange = e => { st.tissot = e.target.checked; schedule(); save(); };
    $('grat').onchange = e => { st.grat = e.target.checked; schedule(); save(); };
    $('linked').onchange = e => { st.linked = e.target.checked; if (st.linked) st.rot = st.rot.map(() => st.rot[0].slice()); schedule(); save(); };
    $('rot0').onclick = () => { st.rot = st.rot.map(() => [0, 0, 0]); schedule(); save(); };
    $('copy2').onclick = () => { TS.setHash('compare', serialize()); TS.copyText(location.href); $('copy2').textContent = 'Link copied'; setTimeout(() => { $('copy2').textContent = 'Copy link'; }, 1500); };
    let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { panels.forEach(P => { P.w = 0; }); schedule(); }, 120); });
    sync(); build();
  }
  return { init, load, serialize, show() { if (ready) { panels.forEach(P => { P.w = 0; }); schedule(); } }, ready: () => ready };
})();
