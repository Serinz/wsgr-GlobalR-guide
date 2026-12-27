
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

const dexHit = q => { const n = dexNo(q); return (...v) => !n ? 0 : v.some(x => +x === n) ? 3 : v.some(x => String(x).startsWith(n)) ? 2 : 0; };

addEventListener('hashchange', e => { if (history.state?.up === undefined) history.replaceState({...history.state, up:new URL(e.oldURL).hash ? 0 : 1}, ''); });
function backBar(on, name){
  let b = $('bk');
  if (!b) { b = document.createElement('div'); b.id = 'bk'; b.innerHTML = '<button type="button"></button>'; document.querySelector('.bar').after(b); b.firstChild.onclick = () => { if (history.state?.up) history.back(); else location.hash = ''; }; }
  b.firstChild.textContent = name; b.hidden = !on;
}

{ const b = document.querySelector('.bar'), a = b?.querySelector('a.on'); if (a && b.scrollWidth > b.clientWidth) b.scrollLeft = a.offsetLeft - (b.clientWidth - a.offsetWidth) / 2; }
