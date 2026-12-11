/* Shared helpers. Global object TS. */
window.TS = (function () {
  const cache = {};
  function getJSON(url) {
    if (!cache[url]) cache[url] = fetch(url).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });
    return cache[url];
  }
  function norm(s) { return (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t);
    const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {} ta.remove(); return Promise.resolve();
  }
  function setHash(mode, q) { const h = '#' + mode + (q ? '?' + q : ''); history.replaceState(null, '', h); TS.lastHash = h; }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
  return { getJSON, norm, copyText, setHash, fmt, lastHash: '' };
})();
