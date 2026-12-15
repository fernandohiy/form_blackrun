/* Utilitários de interface */
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked' || k === 'selected' || k === 'disabled' || k === 'readOnly') el[k] = !!v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
const $ = (sel, root) => (root || document).querySelector(sel);
const uid = (p) => (p || 'x') + Math.random().toString(36).slice(2, 8);
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const OTHER = '__other__';
const ASSET = (name) => (window.BR_ASSETS && window.BR_ASSETS[name]) || ('assets/' + name);

function toast(msg, kind) {
  let wrap = $('#toasts'); if (!wrap) { wrap = h('div', { id: 'toasts', role: 'status', 'aria-live': 'polite' }); document.body.append(wrap); }
  const t = h('div', { class: 'toast ' + (kind || '') }, msg); wrap.append(t);
  setTimeout(() => t.classList.add('out'), 3200); setTimeout(() => t.remove(), 3700);
}
function fmtDate(iso, withTime) {
  try {
    return new Intl.DateTimeFormat('pt-BR', Object.assign({ timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }, withTime === false ? {} : { hour: '2-digit', minute: '2-digit' })).format(new Date(iso));
  } catch (e) { return iso; }
}
function dayKey(iso) {
  const p = {}; for (const x of new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(iso))) p[x.type] = x.value;
  return p.year + '-' + p.month + '-' + p.day;
}
function finishStrip(cls) { return h('div', { class: 'finish ' + (cls || ''), 'aria-hidden': 'true' }); }
function allQuestions(schema) { const out = []; schema.sections.forEach((s) => s.questions.forEach((q) => out.push(Object.assign({ _section: s }, q)))); return out; }
function qLabel(q) { return (q.code ? q.code + '. ' : '') + q.title; }

/* Valor final (o que é salvo) a partir do estado do formulário */
function finalValue(q, st) {
  const v = st[q.id]; const ot = (st[q.id + '::other'] || '').trim();
  if (q.type === 'single') { if (v === OTHER) return 'Outro: ' + ot; return v === undefined || v === '' ? undefined : v; }
  if (q.type === 'multi') { if (!Array.isArray(v) || !v.length) return undefined; return v.map((x) => x === OTHER ? 'Outro: ' + ot : x); }
  if (q.type === 'grid') { if (!v || !Object.keys(v).length) return undefined; return v; }
  if (q.type === 'scale' || q.type === 'nps') return typeof v === 'number' ? v : undefined;
  if (typeof v === 'string') { const t = v.trim(); return t ? t : undefined; }
  return undefined;
}

/* Diálogos próprios (alert/confirm nativos são bloqueados em alguns ambientes) */
function ask(message, opts) {
  opts = opts || {};
  return new Promise((resolve) => {
    const prev = document.activeElement;
    const close = (v) => { wrap.remove(); document.removeEventListener('keydown', onKey); if (prev && prev.focus) prev.focus(); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape') close(false); };
    const ok = h('button', { class: 'btn ' + (opts.danger ? 'danger' : 'primary') + ' sm', type: 'button', onclick: () => close(true) }, opts.ok || 'Confirmar');
    const wrap = h('div', { class: 'modal-wrap', onclick: (e) => { if (e.target === wrap) close(false); } },
      h('div', { class: 'modal card', role: 'dialog', 'aria-modal': 'true' },
        h('p', { class: 'modal-msg' }, message),
        h('div', { class: 'modal-actions' }, opts.alert ? null : h('button', { class: 'btn ghost sm', type: 'button', onclick: () => close(false) }, opts.cancel || 'Cancelar'), ok)));
    document.body.append(wrap); document.addEventListener('keydown', onKey); ok.focus();
  });
}
const notice = (message) => ask(message, { alert: true, ok: 'Entendi' });
