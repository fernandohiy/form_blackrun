/* ================= Área do administrador ================= */
const TYPES = [
  ['single', 'Múltipla escolha (uma resposta)'],
  ['multi', 'Caixas de seleção (várias respostas)'],
  ['scale', 'Escala linear'],
  ['nps', 'NPS (0 a 10)'],
  ['grid', 'Grade de múltipla escolha'],
  ['text', 'Resposta curta'],
  ['paragraph', 'Parágrafo'],
  ['email', 'Email (identificação)'],
];
const adm = { formId: 'creators', view: 'editor', sub: 'resumo', forms: {}, saved: {}, drafts: {}, accept: {}, responses: {}, counts: {}, idx: {}, search: '' };

function isDirty(fid) {
  const f = adm.forms[fid]; if (!f) return false;
  return JSON.stringify(adm.drafts[fid]) !== adm.saved[fid] || adm.accept[fid] !== f.accepting;
}
window.addEventListener('beforeunload', (e) => { if (Object.keys(adm.forms).some(isDirty)) { e.preventDefault(); e.returnValue = ''; } });

async function renderAdmin(root) {
  const sess = API.session();
  if (!sess) return renderLogin(root);
  root.replaceChildren(h('div', { class: 'loading' }, h('img', { src: ASSET('buddy.png'), alt: '' }), h('span', null, 'Carregando painel…')));
  try {
    if (!(await API.isAdmin())) {
      return root.replaceChildren(h('div', { class: 'login' }, h('div', { class: 'card login-card' },
        h('img', { src: ASSET('logo-v-grad.png'), alt: 'Black Run', class: 'login-logo' }),
        h('h2', { class: 'display' }, 'Acesso restrito'),
        h('p', null, 'A conta ' + (sess.email || '') + ' não tem permissão de administrador. Peça para incluírem seu email na tabela de administradores.'),
        h('button', { class: 'btn ghost', onclick: async () => { await API.logout(); renderAdmin(root); } }, 'Sair'))));
    }
    const forms = await API.listForms();
    for (const f of forms) { adm.forms[f.id] = f; adm.saved[f.id] = JSON.stringify(f.schema); adm.drafts[f.id] = clone(f.schema); adm.accept[f.id] = f.accepting; }
    if (!adm.forms[adm.formId]) adm.formId = forms[0] ? forms[0].id : 'creators';
    await Promise.all(forms.map(async (f) => { try { adm.counts[f.id] = await API.countResponses(f.id); } catch (e) { adm.counts[f.id] = 0; } }));
  } catch (e) {
    if (e.code === 'AUTH') { await API.logout(); return renderLogin(root, e.message); }
    return root.replaceChildren(h('div', { class: 'login' }, h('div', { class: 'card login-card' }, h('h2', { class: 'display' }, 'Erro ao carregar'), h('p', null, e.message), h('button', { class: 'btn primary', onclick: () => renderAdmin(root) }, 'Tentar de novo'))));
  }
  drawAdmin(root);
}

function renderLogin(root, err) {
  const email = h('input', { class: 'txt', type: 'email', placeholder: 'email@b4you.com.br', autocomplete: 'username', required: true });
  const pw = h('input', { class: 'txt', type: 'password', placeholder: 'Senha', autocomplete: 'current-password', required: true });
  const msg = h('p', { class: 'err', role: 'alert' }, err || '');
  const btn = h('button', { class: 'btn primary wide', type: 'submit' }, 'Entrar');
  const form = h('form', { class: 'card login-card', onsubmit: async (e) => {
    e.preventDefault(); btn.disabled = true; btn.textContent = 'Entrando…'; msg.textContent = '';
    try { await API.login(email.value.trim(), pw.value); renderAdmin(root); } catch (x) { msg.textContent = x.message; btn.disabled = false; btn.textContent = 'Entrar'; }
  } },
  h('img', { src: ASSET('logo-v-grad.png'), alt: 'Black Run B4You', class: 'login-logo' }),
  h('h2', { class: 'display' }, 'Painel do administrador'),
  h('p', { class: 'muted' }, 'Edite os formulários, acompanhe as respostas e exporte para Excel.'),
  DEMO ? h('p', { class: 'demo-note' }, 'Modo demonstração: use qualquer email e a senha ', h('code', null, 'blackrun'), '.') : null,
  h('label', { class: 'fld' }, h('span', null, 'Email'), email),
  h('label', { class: 'fld' }, h('span', null, 'Senha'), pw),
  msg, btn);
  root.replaceChildren(h('div', { class: 'login' }, form));
  email.focus();
}

function publicUrl(fid, extra) {
  const u = new URL(location.href); u.search = ''; u.hash = 'f=' + fid + (extra || '');
  return u.toString();
}

function drawAdmin(root) {
  root = root || $('#app');
  const fid = adm.formId; const f = adm.forms[fid];
  const sess = API.session() || {};
  const formTabs = h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Formulário' },
    Object.keys(adm.forms).map((id) => h('button', { role: 'tab', 'aria-selected': String(id === fid), class: id === fid ? 'on' : '', onclick: () => { adm.formId = id; drawAdmin(); } },
      (FORM_LINKS[id] || id), h('span', { class: 'badge' }, String(adm.counts[id] || 0)), isDirty(id) ? h('span', { class: 'dot', title: 'Alterações não salvas' }) : null)));
  const views = h('div', { class: 'tabs', role: 'tablist' },
    [['editor', 'Perguntas'], ['respostas', 'Respostas'], ['config', 'Configurações']].map(([v, l]) => h('button', { role: 'tab', 'aria-selected': String(adm.view === v), class: adm.view === v ? 'on' : '', onclick: () => { adm.view = v; drawAdmin(); } }, l, v === 'respostas' ? h('span', { class: 'badge' }, String(adm.counts[fid] || 0)) : null)));
  const main = h('main', { class: 'adm-main' });
  const page = h('div', { class: 'admin' },
    h('header', { class: 'adm-top' },
      h('img', { src: ASSET('wordmark-grad.png'), alt: 'Black Run', class: 'adm-logo' }),
      h('span', { class: 'adm-title hide-sm' }, 'Pesquisa pós-campanha · Admin'),
      h('span', { class: 'grow' }),
      h('span', { class: 'muted small hide-sm' }, sess.email || ''),
      h('button', { class: 'btn ghost sm', onclick: async () => { if (Object.keys(adm.forms).some(isDirty) && !(await ask('Há alterações não salvas. Sair mesmo assim?', { ok: 'Sair' }))) return; await API.logout(); location.reload(); } }, 'Sair')),
    DEMO ? h('div', { class: 'demo-banner' }, 'Modo demonstração — os dados ficam só neste navegador. Para receber respostas de verdade, conecte o Supabase (veja o README).') : null,
    h('div', { class: 'adm-bar' }, formTabs, views, h('span', { class: 'grow' }),
      h('a', { class: 'btn ghost sm', href: publicUrl(fid), target: '_blank', rel: 'noopener' }, 'Ver formulário ↗'),
      h('button', { class: 'btn primary sm', onclick: () => exportExcel([fid]) }, '⬇ Exportar Excel')),
    !f.accepting ? h('div', { class: 'closed-banner' }, 'Este formulário NÃO está aceitando respostas. Ative em Configurações.') : null,
    main,
    saveBar());
  root.replaceChildren(page);
  if (adm.view === 'editor') renderEditor(main);
  else if (adm.view === 'respostas') renderResponses(main);
  else renderSettings(main);
}

function saveBar() {
  const fid = adm.formId;
  const bar = h('div', { class: 'savebar', id: 'savebar', hidden: !isDirty(fid) },
    h('span', null, 'Alterações não salvas em ', h('strong', null, FORM_LINKS[fid] || fid)),
    h('button', { class: 'btn ghost sm', onclick: async () => { if (!(await ask('Descartar as alterações não salvas?', { ok: 'Descartar', danger: true }))) return; adm.drafts[fid] = JSON.parse(adm.saved[fid]); adm.accept[fid] = adm.forms[fid].accepting; drawAdmin(); } }, 'Descartar'),
    h('button', { class: 'btn primary sm', id: 'save-btn', onclick: saveCurrent }, 'Salvar alterações'));
  return bar;
}
function touch() {
  const bar = $('#savebar'); if (bar) bar.hidden = !isDirty(adm.formId);
  const tab = document.querySelector('.seg button.on'); if (tab) { const d = tab.querySelector('.dot'); if (isDirty(adm.formId) && !d) tab.append(h('span', { class: 'dot', title: 'Alterações não salvas' })); if (!isDirty(adm.formId) && d) d.remove(); }
}

function validateSchema(s) {
  const issues = [];
  if (!s.sections.length) issues.push('O formulário precisa de pelo menos uma seção.');
  if (!allQuestions(s).some((q) => q.type === 'email')) issues.push('Inclua uma pergunta do tipo "Email (identificação)" — ela identifica cada resposta.');
  s.sections.forEach((sec, si) => {
    sec.questions.forEach((q) => {
      const where = 'Seção ' + (si + 1) + ', "' + (q.title || 'pergunta sem título').slice(0, 50) + '"';
      if (!q.title.trim()) issues.push(where + ': a pergunta precisa de um título.');
      if (q.type === 'single' || q.type === 'multi') {
        if (!q.options.length) issues.push(where + ': adicione pelo menos uma opção.');
        const labels = q.options.map((o) => o.label.trim());
        if (labels.some((l) => !l)) issues.push(where + ': há opções em branco.');
        if (new Set(labels).size !== labels.length) issues.push(where + ': há opções repetidas.');
        if (labels.includes('Outro') && q.other) issues.push(where + ': remova a opção "Outro" da lista — ela já é adicionada pelo campo "Incluir Outro".');
      }
      if (q.type === 'grid') {
        if (!q.rows.length || !q.cols.length) issues.push(where + ': a grade precisa de linhas e colunas.');
        if (new Set(q.rows.map((r) => r.label)).size !== q.rows.length) issues.push(where + ': há linhas repetidas na grade.');
        if (new Set(q.cols.map((r) => r.label)).size !== q.cols.length) issues.push(where + ': há colunas repetidas na grade.');
      }
      if (q.type === 'scale' && !(q.scale.min < q.scale.max)) issues.push(where + ': a escala precisa ter mínimo menor que máximo.');
    });
  });
  return issues;
}

async function saveCurrent() {
  const fid = adm.formId; const draft = adm.drafts[fid];
  const issues = validateSchema(draft);
  if (issues.length) { notice('Corrija antes de salvar:\n\n• ' + issues.join('\n• ')); return; }
  const btn = $('#save-btn'); if (btn) { btn.disabled = true; btn.textContent = 'Salvando…'; }
  try {
    const f = await API.saveForm(fid, draft, adm.accept[fid], adm.forms[fid].version);
    adm.forms[fid] = f; adm.saved[fid] = JSON.stringify(f.schema); adm.drafts[fid] = clone(f.schema); adm.accept[fid] = f.accepting;
    toast('Formulário salvo. Novos participantes já veem a versão atualizada.', 'ok');
    drawAdmin();
  } catch (e) {
    toast(e.message, 'bad'); if (btn) { btn.disabled = false; btn.textContent = 'Salvar alterações'; }
  }
}

/* ---------------- Editor ---------------- */
function rerenderEditor() { const y = window.scrollY; const main = $('.adm-main'); renderEditor(main); window.scrollTo(0, y); touch(); }

function renderEditor(main) {
  const fid = adm.formId; const s = adm.drafts[fid];
  const count = adm.counts[fid] || 0;
  const bind = (obj, key) => (e) => { obj[key] = e.target.value; touch(); };
  const head = h('div', { class: 'card ed-head' },
    h('div', { class: 'ed-head-bar' }),
    h('label', { class: 'fld' }, h('span', null, 'Título do formulário'), h('input', { class: 'txt big', value: s.title, oninput: bind(s, 'title') })),
    h('label', { class: 'fld' }, h('span', null, 'Rótulo do público (aparece no topo)'), h('input', { class: 'txt', value: s.eyebrow || '', oninput: bind(s, 'eyebrow') })),
    h('label', { class: 'fld' }, h('span', null, 'Texto de abertura'), autoTa(s.description, (v) => { s.description = v; touch(); }, 3)));
  const warn = count ? h('div', { class: 'note' }, 'Este formulário já tem ', h('strong', null, count + ' resposta' + (count > 1 ? 's' : '')), '. Pode editar à vontade; só lembre que renomear uma opção separa as contagens antigas e novas no resumo.') : null;
  main.replaceChildren(h('div', { class: 'editor' }, warn, head, s.sections.map((sec, si) => sectionEditor(s, sec, si)),
    h('button', { class: 'btn ghost add-sec', onclick: () => { s.sections.push({ id: uid('s'), title: 'Nova seção', description: '', next: 'next', questions: [] }); rerenderEditor(); } }, '+ Adicionar seção no final')));
}

function autoTa(value, onv, rows, placeholder) {
  const ta = h('textarea', { class: 'txt', rows: rows || 1, placeholder: placeholder || null, oninput: (e) => { onv(e.target.value); autoGrow(e.target); } });
  ta.value = value || ''; setTimeout(() => autoGrow(ta), 0); return ta;
}

function sectionTargets(s, si) {
  return [['next', 'Continuar para a próxima seção']].concat(s.sections.map((x, i) => [x.id, 'Ir para a seção ' + (i + 1) + ' (' + (x.title || 'sem título').slice(0, 40) + ')']).filter((_, i) => i !== si), [['submit', 'Enviar formulário']]);
}
function selectEl(opts, value, onchange, cls) {
  return h('select', { class: 'sel ' + (cls || ''), onchange: (e) => onchange(e.target.value) }, opts.map(([v, l]) => h('option', { value: v, selected: v === value }, l)));
}
function iconBtn(label, title, onclick, disabled) { return h('button', { class: 'ibtn', type: 'button', title, 'aria-label': title, onclick, disabled }, label); }

function sectionEditor(s, sec, si) {
  const n = s.sections.length;
  const move = (d) => { const a = s.sections; [a[si], a[si + d]] = [a[si + d], a[si]]; rerenderEditor(); };
  return h('section', { class: 'sec-ed' },
    h('div', { class: 'sec-tag' }, 'Seção ' + (si + 1) + ' de ' + n),
    h('div', { class: 'card sec-card' },
      h('div', { class: 'row' },
        h('input', { class: 'txt big grow', value: sec.title, placeholder: 'Título da seção', oninput: (e) => { sec.title = e.target.value; touch(); } }),
        iconBtn('↑', 'Mover seção para cima', () => move(-1), si === 0),
        iconBtn('↓', 'Mover seção para baixo', () => move(1), si === n - 1),
        iconBtn('✕', 'Excluir seção', async () => {
          if (n === 1) return notice('O formulário precisa de pelo menos uma seção.');
          if (!(await ask('Excluir a seção "' + sec.title + '" e suas ' + sec.questions.length + ' perguntas?', { ok: 'Excluir', danger: true }))) return;
          s.sections.splice(si, 1);
          for (const x of s.sections) { if (x.next === sec.id) x.next = 'next'; for (const q of x.questions) for (const o of q.options || []) if (o.goTo === sec.id) o.goTo = 'next'; }
          rerenderEditor();
        })),
      autoTa(sec.description, (v) => { sec.description = v; touch(); }, 1, 'Descrição da seção (opcional)')),
    sec.questions.map((q, qi) => questionEditor(s, sec, si, q, qi)),
    h('div', { class: 'sec-foot' },
      h('button', { class: 'btn ghost sm', onclick: () => { sec.questions.push({ id: uid('q'), code: '', type: 'single', title: 'Nova pergunta', description: '', required: true, options: [{ id: uid('o'), label: 'Opção 1' }], other: false }); rerenderEditor(); } }, '+ Pergunta'),
      h('label', { class: 'inline' }, h('span', null, 'Depois da seção ' + (si + 1) + ':'), selectEl(sectionTargets(s, si), sec.next || 'next', (v) => { sec.next = v; touch(); })),
      h('button', { class: 'btn ghost sm', onclick: () => { s.sections.splice(si + 1, 0, { id: uid('s'), title: 'Nova seção', description: '', next: 'next', questions: [] }); rerenderEditor(); } }, '+ Seção abaixo')));
}

function normalizeType(q, t) {
  q.type = t;
  if ((t === 'single' || t === 'multi') && !Array.isArray(q.options)) q.options = [{ id: uid('o'), label: 'Opção 1' }];
  if ((t === 'single' || t === 'multi') && q.other === undefined) q.other = false;
  if (t === 'multi' && q.max === undefined) q.max = null;
  if (t === 'scale') q.scale = { min: 1, max: 5, minLabel: (q.scale && q.scale.minLabel) || '', maxLabel: (q.scale && q.scale.maxLabel) || '' };
  if (t === 'nps') q.scale = { min: 0, max: 10, minLabel: 'Nada provável', maxLabel: 'Extremamente provável' };
  if (t === 'grid') { if (!q.rows) q.rows = [{ id: uid('r'), label: 'Linha 1' }]; if (!q.cols) q.cols = [{ id: uid('c'), label: 'Coluna 1' }]; }
}

function questionEditor(s, sec, si, q, qi) {
  const list = sec.questions;
  const move = (d) => { [list[qi], list[qi + d]] = [list[qi + d], list[qi]]; rerenderEditor(); };
  const body = h('div', { class: 'q-body' });
  if (q.type === 'single' || q.type === 'multi') body.append(optionsEditor(s, si, q));
  else if (q.type === 'scale') body.append(h('div', { class: 'row wrap' },
    h('label', { class: 'inline' }, 'De', selectEl([['0', '0'], ['1', '1']], String(q.scale.min), (v) => { q.scale.min = +v; touch(); })),
    h('label', { class: 'inline' }, 'até', selectEl([2, 3, 4, 5, 6, 7, 8, 9, 10].map((x) => [String(x), String(x)]), String(q.scale.max), (v) => { q.scale.max = +v; touch(); })),
    h('label', { class: 'inline grow' }, 'Rótulo do mínimo', h('input', { class: 'txt', value: q.scale.minLabel || '', oninput: (e) => { q.scale.minLabel = e.target.value; touch(); } })),
    h('label', { class: 'inline grow' }, 'Rótulo do máximo', h('input', { class: 'txt', value: q.scale.maxLabel || '', oninput: (e) => { q.scale.maxLabel = e.target.value; touch(); } }))));
  else if (q.type === 'nps') body.append(h('div', { class: 'row wrap' },
    h('label', { class: 'inline grow' }, 'Rótulo do 0', h('input', { class: 'txt', value: q.scale.minLabel || '', oninput: (e) => { q.scale.minLabel = e.target.value; touch(); } })),
    h('label', { class: 'inline grow' }, 'Rótulo do 10', h('input', { class: 'txt', value: q.scale.maxLabel || '', oninput: (e) => { q.scale.maxLabel = e.target.value; touch(); } }))));
  else if (q.type === 'grid') {
    const linesEd = (key, label) => h('label', { class: 'fld grow' }, h('span', null, label + ' (uma por linha)'), autoTa(q[key].map((r) => r.label).join('\n'), (v) => {
      const labels = v.split('\n').map((x) => x.trim()).filter(Boolean);
      q[key] = labels.map((l, i) => ({ id: (q[key][i] && q[key][i].id) || uid(key[0]), label: l })); touch();
    }, 3));
    body.append(h('div', { class: 'row wrap top' }, linesEd('rows', 'Linhas'), linesEd('cols', 'Colunas')));
  } else body.append(h('p', { class: 'muted small' }, q.type === 'email' ? 'Campo de email validado (precisa ter @ e domínio). Usado para identificar e cruzar a resposta com a plataforma.' : q.type === 'paragraph' ? 'Resposta longa em texto.' : 'Resposta curta em texto.'));

  return h('div', { class: 'card q-ed' + (q.type === 'email' ? ' identity' : '') },
    h('div', { class: 'q-top' },
      h('input', { class: 'txt code', value: q.code || '', placeholder: 'Cód.', title: 'Código da pergunta (aparece só no painel e no Excel)', oninput: (e) => { q.code = e.target.value; touch(); } }),
      autoTa(q.title, (v) => { q.title = v; touch(); }, 1),
      selectEl(TYPES, q.type, (v) => { normalizeType(q, v); rerenderEditor(); }, 'type-sel')),
    h('input', { class: 'txt desc', value: q.description || '', placeholder: 'Descrição ou instrução (opcional)', oninput: (e) => { q.description = e.target.value; touch(); } }),
    body,
    h('div', { class: 'q-foot' },
      h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: !!q.required, onchange: (e) => { q.required = e.target.checked; touch(); } }), h('i'), 'Obrigatória'),
      h('span', { class: 'grow' }),
      s.sections.length > 1 ? selectEl([['', 'Mover para…']].concat(s.sections.map((x, i) => [x.id, 'Seção ' + (i + 1)]).filter((_, i) => i !== si)), '', (v) => { if (!v) return; list.splice(qi, 1); s.sections.find((x) => x.id === v).questions.push(q); rerenderEditor(); toast('Pergunta movida para o fim da seção escolhida.'); }, 'sm') : null,
      iconBtn('↑', 'Mover para cima', () => move(-1), qi === 0),
      iconBtn('↓', 'Mover para baixo', () => move(1), qi === list.length - 1),
      iconBtn('⧉', 'Duplicar', () => { const c = clone(q); c.id = uid('q'); c.code = (q.code || '') + (q.code ? '-cópia' : ''); (c.options || []).forEach((o) => { o.id = uid('o'); }); list.splice(qi + 1, 0, c); rerenderEditor(); }),
      iconBtn('🗑', 'Excluir pergunta', async () => { if (await ask('Excluir esta pergunta? As respostas antigas continuam no Excel como "pergunta removida".', { ok: 'Excluir', danger: true })) { list.splice(qi, 1); rerenderEditor(); } })));
}

function optionsEditor(s, si, q) {
  const wrap = h('div', { class: 'opt-ed' });
  const targets = sectionTargets(s, si);
  q.options.forEach((o, oi) => {
    wrap.append(h('div', { class: 'opt-row' },
      h('span', { class: 'mark ' + q.type, 'aria-hidden': 'true' }),
      h('input', { class: 'txt grow', value: o.label, 'aria-label': 'Opção ' + (oi + 1), oninput: (e) => { o.label = e.target.value; touch(); } }),
      q.type === 'multi' ? h('label', { class: 'mini', title: 'Ao marcar esta opção, as outras são desmarcadas (ex.: "Não mudei nada")' }, h('input', { type: 'checkbox', checked: !!o.exclusive, onchange: (e) => { o.exclusive = e.target.checked || undefined; touch(); } }), 'exclusiva') : null,
      q.type === 'single' && q.branching ? selectEl(targets, o.goTo || 'next', (v) => { o.goTo = v; touch(); }, 'sm goto') : null,
      iconBtn('↑', 'Subir opção', () => { [q.options[oi], q.options[oi - 1]] = [q.options[oi - 1], q.options[oi]]; rerenderEditor(); }, oi === 0),
      iconBtn('✕', 'Remover opção', () => { q.options.splice(oi, 1); rerenderEditor(); })));
  });
  if (q.other) wrap.append(h('div', { class: 'opt-row ghosted' }, h('span', { class: 'mark ' + q.type }), h('span', { class: 'grow muted' }, 'Outro: (campo de texto livre)')));
  wrap.append(h('div', { class: 'row wrap opt-actions' },
    h('button', { class: 'btn ghost sm', onclick: () => { q.options.push({ id: uid('o'), label: 'Opção ' + (q.options.length + 1) }); rerenderEditor(); const ins = document.activeElement; if (ins) ins.blur(); } }, '+ Adicionar opção'),
    h('label', { class: 'mini' }, h('input', { type: 'checkbox', checked: !!q.other, onchange: (e) => { q.other = e.target.checked; rerenderEditor(); } }), 'Incluir "Outro" com campo de texto'),
    q.type === 'multi' ? h('label', { class: 'mini' }, 'Limite de seleções', h('input', { class: 'txt num', type: 'number', min: 1, max: 50, value: q.max || '', placeholder: 'sem', oninput: (e) => { const v = parseInt(e.target.value, 10); q.max = v > 0 ? v : null; touch(); } })) : null,
    q.type === 'single' ? h('label', { class: 'mini' }, h('input', { type: 'checkbox', checked: !!q.branching, onchange: (e) => { q.branching = e.target.checked; if (!q.branching) q.options.forEach((o) => { delete o.goTo; }); rerenderEditor(); } }), 'Ir para seção com base na resposta') : null));
  return wrap;
}

/* ---------------- Respostas ---------------- */
async function loadResponses(fid, force) {
  if (!adm.responses[fid] || force) {
    adm.responses[fid] = await API.listResponses(fid);
    adm.counts[fid] = adm.responses[fid].length;
  }
  return adm.responses[fid];
}

async function renderResponses(main) {
  const fid = adm.formId;
  main.replaceChildren(h('div', { class: 'loading inline' }, h('img', { src: ASSET('buddy.png'), alt: '' }), h('span', null, 'Carregando respostas…')));
  let rs;
  try { rs = await loadResponses(fid); } catch (e) { main.replaceChildren(h('div', { class: 'card' }, h('p', null, e.message))); return; }
  if (adm.formId !== fid || adm.view !== 'respostas') return;
  const schema = adm.forms[fid].schema;
  const today = dayKey(new Date().toISOString());
  const byDay = new Map(); for (const r of rs) { const k = dayKey(r.created_at); byDay.set(k, (byDay.get(k) || 0) + 1); }
  const last = rs.length ? rs[rs.length - 1].created_at : null;
  const toolbar = h('div', { class: 'row wrap resp-tools' },
    h('div', { class: 'seg' }, [['resumo', 'Resumo'], ['individual', 'Individual']].map(([v, l]) => h('button', { class: adm.sub === v ? 'on' : '', onclick: () => { adm.sub = v; renderResponses(main); } }, l))),
    h('span', { class: 'grow' }),
    DEMO ? h('button', { class: 'btn ghost sm', onclick: async () => { await API.seed(fid, 60); await loadResponses(fid, true); drawAdmin(); } }, '+ 60 respostas de exemplo') : null,
    DEMO ? h('button', { class: 'btn ghost sm', onclick: async () => { if (!(await ask('Apagar todos os dados da demonstração (formulários e respostas)?', { ok: 'Apagar', danger: true }))) return; await API.reset(); location.reload(); } }, 'Zerar demonstração') : null,
    h('button', { class: 'btn ghost sm', onclick: async () => { await loadResponses(fid, true); drawAdmin(); toast('Respostas atualizadas.'); } }, '↻ Atualizar'));
  const tiles = h('div', { class: 'tiles' },
    tile('Respostas', String(rs.length)),
    tile('Hoje', String(byDay.get(today) || 0)),
    tile('Última resposta', last ? fmtDate(last) : '—'),
    timeline(byDay));
  if (!rs.length) {
    main.replaceChildren(toolbar, h('div', { class: 'card empty' }, h('img', { src: ASSET('track.png'), alt: '' }), h('h3', { class: 'display' }, 'Aguardando respostas'), h('p', null, 'Compartilhe o link do formulário. As respostas aparecem aqui assim que chegarem.'), h('code', { class: 'link' }, publicUrl(fid))));
    return;
  }
  main.replaceChildren(toolbar, tiles, adm.sub === 'resumo' ? summaryView(schema, rs) : individualView(schema, rs, main));
}

function tile(label, value) { return h('div', { class: 'tile' }, h('span', { class: 'tile-l' }, label), h('strong', { class: 'tile-v' }, value)); }

function timeline(byDay) {
  const keys = [...byDay.keys()].sort();
  if (!keys.length) return null;
  const days = []; const d0 = new Date(keys[0] + 'T12:00:00Z'); const d1 = new Date(keys[keys.length - 1] + 'T12:00:00Z');
  for (let d = d0; d <= d1 && days.length < 60; d = new Date(d.getTime() + 86400000)) days.push(d.toISOString().slice(0, 10));
  const max = Math.max(...days.map((k) => byDay.get(k) || 0), 1);
  return h('div', { class: 'tile wide' }, h('span', { class: 'tile-l' }, 'Respostas por dia'),
    h('div', { class: 'spark' }, days.map((k) => { const n = byDay.get(k) || 0; const lbl = k.slice(8, 10) + '/' + k.slice(5, 7); return h('div', { class: 'spark-col', tabindex: 0, 'data-tip': lbl + ': ' + n + ' resposta' + (n === 1 ? '' : 's') }, h('i', { style: { height: Math.max(n ? 6 : 2, (n / max) * 100) + '%' } }), h('span', null, lbl)); })));
}

function summaryView(schema, rs) {
  const box = h('div', { class: 'summary' });
  const identity = allQuestions(schema).find((q) => q.type === 'email');
  schema.sections.forEach((sec, si) => {
    box.append(h('h3', { class: 'sum-sec display' }, 'Seção ' + (si + 1) + ' · ' + sec.title));
    for (const q0 of sec.questions) {
      const q = Object.assign({ _section: sec }, q0);
      if (identity && q.id === identity.id) { box.append(h('div', { class: 'card sum' }, h('h4', null, qLabel(q)), h('p', { class: 'muted' }, rs.length + ' emails coletados. Veja a lista em "Individual" ou no Excel.'))); continue; }
      const s = summarize(q, rs);
      const card = h('div', { class: 'card sum' }, h('h4', null, qLabel(q)),
        h('p', { class: 'muted small' }, s.answered + ' resposta' + (s.answered === 1 ? '' : 's') + (s.seen !== rs.length ? ' · ' + s.seen + ' pessoas chegaram a esta seção' : '') + (q.type === 'multi' ? ' · % sobre quem respondeu (várias escolhas por pessoa)' : '')));
      if (s.rows) { card.append(barsH(s.rows, s.answered)); if (s.others.length) card.append(otherList(s.others)); }
      else if (s.dist) { if (q.type === 'nps') card.append(npsBlock(s)); card.append(columns(s, q)); }
      else if (s.matrix) card.append(gridTable(s));
      else card.append(textList(s.texts));
      box.append(card);
    }
  });
  return box;
}

function barsH(rows, denom) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return h('div', { class: 'bars' }, rows.map((r) => h('div', { class: 'bar-row' + (r.legacy ? ' legacy' : ''), tabindex: 0, 'data-tip': r.label + ': ' + r.count + ' (' + fmtPct(r.count, denom) + ')' },
    h('span', { class: 'bar-l' }, r.label, r.legacy ? h('em', null, ' (opção antiga)') : null),
    h('span', { class: 'bar-t' }, h('i', { style: { width: (r.count / max) * 100 + '%' } })),
    h('span', { class: 'bar-v' }, h('b', null, String(r.count)), ' · ' + fmtPct(r.count, denom)))));
}
function columns(s, q) {
  const entries = Object.entries(s.dist).map(([k, v]) => [Number(k), v]).sort((a, b) => a[0] - b[0]);
  const max = Math.max(1, ...entries.map((e) => e[1]));
  return h('div', null,
    h('div', { class: 'cols' }, entries.map(([k, v]) => h('div', { class: 'col', tabindex: 0, 'data-tip': k + ': ' + v + ' (' + fmtPct(v, s.answered) + ')' },
      h('span', { class: 'col-v' }, String(v)),
      h('div', { class: 'col-t' }, h('i', { class: q.type === 'nps' ? (k >= 9 ? 'prom' : k >= 7 ? 'pass' : 'detr') : '', style: { height: (v / max) * 100 + '%' } })),
      h('span', { class: 'col-l' }, String(k))))),
    h('div', { class: 'scale-labels' }, h('span', null, q.scale.min + ' = ' + (q.scale.minLabel || '')), h('span', null, 'Média: ' + (s.mean === null ? '—' : s.mean.toLocaleString('pt-BR', { maximumFractionDigits: 2 }))), h('span', null, q.scale.max + ' = ' + (q.scale.maxLabel || ''))));
}
function npsBlock(s) {
  const n = s.prom + s.pass + s.detr;
  return h('div', { class: 'nps-row' },
    h('div', { class: 'nps-score' }, h('span', null, 'NPS'), h('strong', null, s.nps === null ? '—' : (s.nps > 0 ? '+' : '') + s.nps)),
    h('div', { class: 'nps-parts' },
      h('div', null, h('i', { class: 'sw prom' }), 'Promotores (9–10): ', h('b', null, s.prom), ' · ' + fmtPct(s.prom, n)),
      h('div', null, h('i', { class: 'sw pass' }), 'Neutros (7–8): ', h('b', null, s.pass), ' · ' + fmtPct(s.pass, n)),
      h('div', null, h('i', { class: 'sw detr' }), 'Detratores (0–6): ', h('b', null, s.detr), ' · ' + fmtPct(s.detr, n))));
}
function gridTable(s) {
  const cols = s.matrix[0] ? s.matrix[0].cells.map((c) => c.label) : [];
  return h('div', { class: 'tbl-wrap' }, h('table', { class: 'gtbl' },
    h('thead', null, h('tr', null, h('th', null, ''), cols.map((c) => h('th', null, c)))),
    h('tbody', null, s.matrix.map((row) => { const tot = row.cells.reduce((a, c) => a + c.count, 0); return h('tr', null, h('th', null, row.label), row.cells.map((c) => h('td', { 'data-tip': row.label + ' → ' + c.label + ': ' + c.count + ' (' + fmtPct(c.count, tot) + ' da linha)', style: { background: `rgba(91,234,211,${tot ? (0.08 + 0.62 * c.count / tot).toFixed(3) : 0})` } }, h('b', null, String(c.count)), h('small', null, fmtPct(c.count, tot))))); }))));
}
function textList(texts) {
  const LIM = 15; let shown = LIM;
  const ul = h('ul', { class: 'texts' });
  const more = h('button', { class: 'link-btn small', onclick: () => { shown += 30; fill(); } });
  function fill() { ul.replaceChildren(...texts.slice(0, shown).map((t) => h('li', null, h('p', null, t.text), h('small', null, fmtDate(t.at) + (t.email ? ' · ' + t.email : ''))))); more.hidden = texts.length <= shown; more.textContent = 'Ver mais (' + (texts.length - shown) + ')'; }
  fill();
  return texts.length ? h('div', null, ul, more) : h('p', { class: 'muted' }, 'Nenhuma resposta em texto ainda.');
}
function otherList(others) {
  return h('details', { class: 'others' }, h('summary', null, 'Ver respostas em "Outro" (' + others.length + ')'), h('ul', { class: 'texts' }, others.slice().reverse().map((o) => h('li', null, h('p', null, o.text), h('small', null, fmtDate(o.at))))));
}

function individualView(schema, rs, main) {
  const fid = adm.formId;
  const term = adm.search.trim().toLowerCase();
  const list = term ? rs.filter((r) => r.email.includes(term)) : rs;
  let i = Math.min(adm.idx[fid] || 0, Math.max(0, list.length - 1));
  const r = list[i];
  const search = h('input', { class: 'txt', type: 'search', placeholder: 'Buscar por email…', value: adm.search, oninput: (e) => { adm.search = e.target.value; adm.idx[fid] = 0; const pos = e.target.selectionStart; renderResponses(main).then(() => { const s = $('.ind-search input'); if (s) { s.focus(); s.setSelectionRange(pos, pos); } }); } });
  const nav = h('div', { class: 'row ind-nav' },
    iconBtn('‹', 'Anterior', () => { adm.idx[fid] = i - 1; renderResponses(main); }, i <= 0),
    h('span', null, list.length ? (i + 1) + ' de ' + list.length : '0 resultados'),
    iconBtn('›', 'Próxima', () => { adm.idx[fid] = i + 1; renderResponses(main); }, i >= list.length - 1));
  const box = h('div', { class: 'individual' }, h('div', { class: 'card row wrap ind-bar' }, h('div', { class: 'ind-search grow' }, search), nav));
  if (!r) { box.append(h('div', { class: 'card' }, h('p', null, 'Nenhuma resposta encontrada.'))); return box; }
  const head = h('div', { class: 'card ind-head' },
    h('div', null, h('strong', null, r.email), h('p', { class: 'muted small' }, 'Enviada em ' + fmtDate(r.created_at))),
    h('button', { class: 'btn danger sm', onclick: async () => {
      if (!(await ask('Excluir permanentemente a resposta de ' + r.email + '?', { ok: 'Excluir', danger: true }))) return;
      try { await API.deleteResponse(r.id); adm.responses[fid] = rs.filter((x) => x.id !== r.id); adm.counts[fid] = adm.responses[fid].length; toast('Resposta excluída.'); drawAdmin(); } catch (e) { toast(e.message, 'bad'); }
    } }, 'Excluir resposta'));
  box.append(head);
  const path = Array.isArray(r.path) ? r.path : schema.sections.map((s) => s.id);
  for (const sid of path) {
    const sec = schema.sections.find((s) => s.id === sid); if (!sec) continue;
    box.append(h('h3', { class: 'sum-sec display' }, sec.title));
    for (const q of sec.questions) {
      const v = r.answers[q.id];
      let shown;
      if (v === undefined) shown = h('span', { class: 'muted' }, 'Sem resposta');
      else if (Array.isArray(v)) shown = h('ul', { class: 'chips' }, v.map((x) => h('li', null, x)));
      else if (v && typeof v === 'object') shown = h('table', { class: 'kv' }, Object.entries(v).map(([k, x]) => h('tr', null, h('th', null, k), h('td', null, x))));
      else shown = h('p', { class: 'ans' }, String(v));
      box.append(h('div', { class: 'card ind-q' }, h('h4', null, qLabel(q)), shown));
    }
  }
  return box;
}

/* ---------------- Configurações ---------------- */
function renderSettings(main) {
  const fid = adm.formId; const s = adm.drafts[fid];
  s.settings = s.settings || {};
  const st = s.settings;
  const sw = (label, help, checked, on) => h('label', { class: 'switch row-sw' }, h('input', { type: 'checkbox', checked, onchange: (e) => on(e.target.checked) }), h('i'), h('div', null, h('strong', null, label), h('p', { class: 'muted small' }, help)));
  const allowTa = h('textarea', { class: 'txt', rows: 6, placeholder: 'Cole aqui os emails autorizados (um por linha, ou separados por vírgula/ponto e vírgula)' });
  const allowInfo = h('p', { class: 'muted small' }, 'Carregando lista…');
  const allowBox = h('div', { class: 'allow', hidden: !st.restrictToList },
    allowInfo, allowTa,
    h('div', { class: 'row wrap' },
      h('button', { class: 'btn ghost sm', onclick: async (e) => {
        const emails = [...new Set(allowTa.value.split(/[\s,;]+/).map((x) => x.trim().toLowerCase()).filter((x) => EMAIL_RE.test(x)))];
        e.target.disabled = true;
        try { const n = await API.setAllowlist(fid, emails); allowInfo.textContent = (typeof n === 'number' ? n : emails.length) + ' emails autorizados.'; toast('Lista salva.', 'ok'); } catch (x) { toast(x.message, 'bad'); }
        e.target.disabled = false;
      } }, 'Salvar lista de emails'),
      h('span', { class: 'muted small' }, 'A lista é salva separadamente, na hora.')));
  API.getAllowlist(fid).then((l) => { allowTa.value = l.join('\n'); allowInfo.textContent = l.length + ' emails autorizados.'; }).catch((e) => { allowInfo.textContent = e.message; });
  const link = publicUrl(fid);
  const pre = publicUrl(fid, '&email=EMAIL_DA_PESSOA');
  const copy = (t) => { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Link copiado.')).catch(() => notice('Copie o link: ' + t)); };
  main.replaceChildren(h('div', { class: 'settings' },
    h('div', { class: 'card' }, h('h3', { class: 'display' }, 'Respostas'),
      sw('Aceitando respostas', 'Desative para encerrar a pesquisa. Quem abrir o link verá "Pesquisa encerrada".', adm.accept[fid], (v) => { adm.accept[fid] = v; touch(); }),
      sw('Limitar a 1 resposta por email', 'Impede que o mesmo email responda duas vezes.', !!st.onePerEmail, (v) => { st.onePerEmail = v; touch(); }),
      sw('Só emails autorizados podem responder', 'Garante que apenas creators (ou produtores) da campanha respondam este formulário. Requer salvar a lista abaixo.', !!st.restrictToList, (v) => { st.restrictToList = v; allowBox.hidden = !v; touch(); }),
      allowBox,
      h('p', { class: 'muted small' }, 'As mudanças acima (exceto a lista de emails) só valem depois de clicar em "Salvar alterações".')),
    h('div', { class: 'card' }, h('h3', { class: 'display' }, 'Mensagem de confirmação'),
      autoTa(st.confirmation || '', (v) => { st.confirmation = v; touch(); }, 2)),
    h('div', { class: 'card' }, h('h3', { class: 'display' }, 'Links para divulgar'),
      h('p', { class: 'muted small' }, 'Link do formulário ' + (FORM_LINKS[fid] || fid) + ':'),
      h('div', { class: 'row' }, h('code', { class: 'link grow' }, link), h('button', { class: 'btn ghost sm', onclick: () => copy(link) }, 'Copiar')),
      h('p', { class: 'muted small' }, 'Link pré-preenchido (troque EMAIL_DA_PESSOA pelo email de cada pessoa no disparo):'),
      h('div', { class: 'row' }, h('code', { class: 'link grow' }, pre), h('button', { class: 'btn ghost sm', onclick: () => copy(pre) }, 'Copiar'))),
    h('div', { class: 'card' }, h('h3', { class: 'display' }, 'Estrutura original'),
      h('p', { class: 'muted small' }, 'Restaura as perguntas exatamente como no documento da pesquisa. Você ainda precisa clicar em "Salvar alterações".'),
      h('button', { class: 'btn ghost sm', onclick: async () => { if (!(await ask('Substituir as perguntas atuais pela estrutura original?', { ok: 'Substituir' }))) return; adm.drafts[fid] = clone(DEFAULT_FORMS[fid] || s); touch(); toast('Estrutura original carregada. Revise e salve.'); drawAdmin(); } }, 'Restaurar estrutura original'))));
}

/* ---------------- Exportação ---------------- */
async function exportExcel(fids) {
  toast('Gerando planilha…');
  try {
    const sheets = [];
    for (const fid of fids) { const rs = await loadResponses(fid); sheets.push(...buildExportSheets(fid, adm.forms[fid].schema, rs)); }
    const blob = XLSX_MINI.build(sheets);
    const stamp = dayKey(new Date().toISOString());
    await XLSX_MINI.download(blob, 'blackrun-pesquisa-' + fids.join('-') + '-' + stamp + '.xlsx');
  } catch (e) { toast('Erro ao exportar: ' + e.message, 'bad'); }
}
