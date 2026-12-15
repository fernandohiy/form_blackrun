/* ================= Roteamento ================= */
function routeParams() {
  const p = new URLSearchParams(location.search);
  const hp = new URLSearchParams(location.hash.replace(/^#\/?/, ''));
  for (const [k, v] of hp) p.set(k, v);
  return p;
}
function route() {
  const p = routeParams(); const root = $('#app');
  document.body.classList.toggle('is-admin', p.has('admin'));
  if (p.has('admin')) { renderAdmin(root); return; }
  const f = p.get('f');
  if (f) renderForm(root, f); else renderLanding(root);
  if (DEMO && !$('#demo-pill')) document.body.prepend(h('a', { id: 'demo-pill', href: '#admin' }, 'Modo demonstração · abrir painel admin →'));
}
window.addEventListener('hashchange', () => {
  const pill = $('#demo-pill'); if (pill && routeParams().has('admin')) pill.remove();
  route(); window.scrollTo(0, 0);
});
route();
