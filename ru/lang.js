
(() => {

  addEventListener('click', e => { const a = e.target.closest?.('a.lg'); if (!a) return; if (!a.closest('.lgp')) a.hash = location.hash; try { localStorage.setItem('wsgr.lang', a.lang); } catch (x) {}
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); const to = a.href, n = history.state?.wsgr; if (!n) return location.replace(to);
    addEventListener('popstate', () => location.replace(to), {once:true}); history.go(-n);
  }, true);

  const open = () => document.querySelectorAll('.lgm[open]');
  addEventListener('click', e => open().forEach(d => { if (!d.contains(e.target)) d.open = false; }), true);
  addEventListener('keydown', e => { const d = open()[0]; if (e.key !== 'Escape' || !d) return; e.stopPropagation(); d.open = false; d.firstElementChild.focus(); }, true);
})();
