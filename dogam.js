/* 함선 도감(ship.html), 요리·전시품 도감(goods.html), 내 모항(fleet.html)이 함께 쓰는 화면 도구. 계산과 저장은 calc.js */
const $ = i => document.getElementById(i);
/* 아직 그림을 넣지 않은 함선(12-25): 깨진 그림 대신 같은 크기의 빈 칸을 둔다 */
addEventListener('error', e => { const i = e.target; if (i.tagName === 'IMG' && /img\/shipm?\//.test(i.src)) { if (i.closest('.art')) i.style.aspectRatio = '218/585'; i.src = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='; } }, true);
/* 본문 스크롤: 사이트가 아니라 main 이 스크롤한다. 처음부터 키보드(스페이스·PageDown)로도 내려가게 초점을 둔다 */
const SC = document.querySelector('main');
SC.tabIndex = -1; SC.focus({preventScroll:true});
/* 고정된 찾기 줄에서 조건을 바꾸면 결과의 처음부터 보이게 한다. 찾기 줄이 제자리에 있을 때는 그대로 둔다 */
for (const ev of ['input', 'change']) SC.addEventListener(ev, e => {
  const f = e.target.closest('.find'), n = f?.nextElementSibling; if (!n) return;
  const d = n.getBoundingClientRect().top - f.getBoundingClientRect().bottom; if (d < 0) SC.scrollTop += d;
});
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/* 찾기: 띄어쓰기·대소문자·발음 부호를 무시하고, 한글 초성만 써도 찾는다 */
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase().replace(/[\s.\-·・'"“”]/g, '');
const cho = s => [...s].map(c => { const n = c.charCodeAt(0) - 0xac00; return n >= 0 && n < 11172 ? CHO[n / 588 | 0] : c; }).join('');
const dexNo = q => +(norm(q).match(/^(?:no|№|#)?(\d+)$/) || [])[1] || 0;   // 도감 번호: 7, 007, No. 7, #7
const finder = q => { q = norm(q); const c = q && [...q].every(x => CHO.includes(x)); return keys => !q || keys.some(k => k.includes(q) || c && cho(k).includes(q)); };
/* 상세 화면 위의 '뒤로'(12-24): 도감 안에서 왔으면 온 곳으로, 주소를 바로 열었으면 목록으로. 기록 깊이는 history.state.d */
const Hist = {d:history.state?.d || 0, in:document.referrer.startsWith(location.origin + '/') && history.length > 1};
if (history.state?.d === undefined) history.replaceState({...history.state, d:0}, '');
addEventListener('hashchange', () => { if (history.state?.d === undefined) history.replaceState({...history.state, d:++Hist.d}, ''); else Hist.d = history.state.d; });
function backBar(on){
  let b = $('bk');
  if (!b) { b = document.createElement('div'); b.id = 'bk'; b.innerHTML = '<button type="button">← 뒤로</button>'; document.querySelector('.bar').after(b); b.firstChild.onclick = () => { if (Hist.d > 0 || Hist.in) history.back(); else location.hash = ''; }; }
  b.hidden = !on;
}
