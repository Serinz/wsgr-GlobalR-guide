/* 언어 바꾸기. 모든 화면이 함께 쓴다 */
(() => {
  /* 보던 자리 그대로 다른 언어 화면으로 가고, 고른 언어를 기억한다. 기록에 쌓지 않아 뒤로 가기가 언어만 되돌리지 않는다. 해역 화면은 겹쳐 연 판의 기록부터 걷는다 */
  addEventListener('click', e => { const a = e.target.closest?.('a.lg'); if (!a) return; if (!a.closest('.lgp')) a.hash = location.hash; try { localStorage.setItem('wsgr.lang', a.lang); } catch (x) {}
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); const to = a.href, n = history.state?.wsgr; if (!n) return location.replace(to);
    addEventListener('popstate', () => location.replace(to), {once:true}); history.go(-n);
  }, true);
  /* 언어 목록은 바깥을 누르거나 Esc 를 누르면 닫는다 */
  const open = () => document.querySelectorAll('.lgm[open]');
  addEventListener('click', e => open().forEach(d => { if (!d.contains(e.target)) d.open = false; }), true);
  addEventListener('keydown', e => { const d = open()[0]; if (e.key !== 'Escape' || !d) return; e.stopPropagation(); d.open = false; d.firstElementChild.focus(); }, true);
})();
