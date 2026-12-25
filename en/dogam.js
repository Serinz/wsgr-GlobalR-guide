
const $ = i => document.getElementById(i);

addEventListener('error', e => { const i = e.target; if (i.tagName === 'IMG' && /img\/shipm?\//.test(i.src)) { if (i.closest('.art')) i.style.aspectRatio = '218/585'; i.src = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='; } }, true);

const SC = document.querySelector('main');
SC.tabIndex = -1; SC.focus({preventScroll:true});

for (const ev of ['input', 'change']) SC.addEventListener(ev, e => {
  const f = e.target.closest('.find'), n = f?.nextElementSibling; if (!n) return;
  const d = n.getBoundingClientRect().top - f.getBoundingClientRect().bottom; if (d < 0) SC.scrollTop += d;
});
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase().replace(/[\s.\-·・'"“”]/g, '');
const cho = s => [...s].map(c => { const n = c.charCodeAt(0) - 0xac00; return n >= 0 && n < 11172 ? CHO[n / 588 | 0] : c; }).join('');
const dexNo = q => +(norm(q).match(/^(?:no|№|#)?(\d+)$/) || [])[1] || 0;
const finder = q => { q = norm(q); const c = q && [...q].every(x => CHO.includes(x)); return keys => !q || keys.some(k => k.includes(q) || c && cho(k).includes(q)); };

const Hist = {d:history.state?.d || 0, in:document.referrer.startsWith(location.origin + '/') && history.length > 1};
if (history.state?.d === undefined) history.replaceState({...history.state, d:0}, '');
addEventListener('hashchange', () => { if (history.state?.d === undefined) history.replaceState({...history.state, d:++Hist.d}, ''); else Hist.d = history.state.d; });
function backBar(on){
  let b = $('bk');
  if (!b) { b = document.createElement('div'); b.id = 'bk'; b.innerHTML = '<button type="button">← Back</button>'; document.querySelector('.bar').after(b); b.firstChild.onclick = () => { if (Hist.d > 0 || Hist.in) history.back(); else location.hash = ''; }; }
  b.hidden = !on;
}
