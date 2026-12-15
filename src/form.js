/* ================= Formulário do participante ================= */
const FORM_LINKS = { creators: 'Creators', produtores: 'Produtores' };

function heroBlock(opts) {
  return h('header', { class: 'hero' + (opts.compact ? ' compact' : '') },
    h('div', { class: 'hero-bg', style: { backgroundImage: `url(${ASSET('runner.webp')})` } }),
    h('img', { class: 'hero-halftone', src: ASSET('halftone.webp'), alt: '' }),
    h('div', { class: 'hero-inner' },
      h('img', { class: 'hero-logo', src: ASSET('logo-v-grad.png'), alt: 'Black Run B4You' }),
      opts.eyebrow ? h('p', { class: 'eyebrow' }, opts.eyebrow) : null,
      opts.title ? h('h1', { class: 'hero-title' }, opts.title) : null,
    ),
  );
}
function pageFooter() {
  return h('footer', { class: 'page-foot' }, h('img', { src: ASSET('wordmark-white.png'), alt: 'Black Run', height: 14 }), h('span', null, 'Pesquisa pós-campanha · B4You'));
}

function renderLanding(root) {
  root.replaceChildren(h('div', { class: 'page' },
    heroBlock({ eyebrow: 'Pesquisa pós-campanha', title: 'Como foi a sua corrida?' }),
    finishStrip(),
    h('main', { class: 'container' },
      h('p', { class: 'lead' }, 'Escolha a pesquisa certa para o seu perfil na B4You:'),
      h('div', { class: 'pick' },
        h('a', { class: 'pick-card', href: '#f=creators' }, h('img', { src: ASSET('buddy.png'), alt: '' }), h('strong', null, 'Sou creator'), h('span', null, 'Afiliadas e afiliados que correram a Black Run')),
        h('a', { class: 'pick-card', href: '#f=produtores' }, h('img', { src: ASSET('four-grad.png'), alt: '' }), h('strong', null, 'Sou produtor'), h('span', null, 'Marcas que participaram da campanha')),
      ),
    ),
    pageFooter(),
  ));
}

function renderMessage(root, title, text, img) {
  root.replaceChildren(h('div', { class: 'page' },
    heroBlock({ compact: true }), finishStrip(),
    h('main', { class: 'container' }, h('div', { class: 'card done' },
      img ? h('img', { class: 'done-img', src: ASSET(img), alt: '' }) : null,
      h('h2', { class: 'display' }, title), h('p', null, text))),
    pageFooter()));
}

async function renderForm(root, formId) {
  root.replaceChildren(h('div', { class: 'loading' }, h('img', { src: ASSET('buddy.png'), alt: '' }), h('span', null, 'Carregando…')));
  let form;
  try { form = await API.getForm(formId); } catch (e) {
    if (e.code === 'FORM_NOT_FOUND') return renderMessage(root, 'Pesquisa não encontrada', 'Confira se o link está completo.', null);
    return renderMessage(root, 'Não foi possível carregar', e.message, null);
  }
  if (!form.accepting) return renderMessage(root, 'Pesquisa encerrada', 'Este formulário não está mais aceitando respostas. Obrigado pelo interesse!', 'nocorre.png');
  const schema = form.schema; const secs = schema.sections;
  const DKEY = 'br_draft_' + formId;
  const draft = store.get(DKEY, null) || {};
  const st = draft.st || {};
  let history = Array.isArray(draft.history) && draft.history.length && draft.history.every((i) => i >= 0 && i < secs.length) ? draft.history : [0];
  const pre = routeParams().get('email');
  const emailQ = allQuestions(schema).find((q) => q.type === 'email');
  if (pre && emailQ && !st[emailQ.id]) st[emailQ.id] = pre;
  let busy = false;
  const persist = () => store.set(DKEY, { st, history });

  function predictedLength() {
    let idx = history[history.length - 1]; let n = history.length; let g = 0;
    while (g++ < 40) { const nx = nextSection(schema, idx, st); if (nx === 'submit') break; idx = nx; n++; }
    return n;
  }

  function draw() {
    const cur = history[history.length - 1]; const s = secs[cur];
    const first = history.length === 1;
    const total = predictedLength();
    const nav = h('nav', { class: 'form-nav' });
    const page = h('div', { class: 'page' },
      heroBlock({ eyebrow: 'Pesquisa pós-campanha · ' + (schema.eyebrow || ''), title: first ? 'Black Run: como foi a sua corrida?' : null, compact: !first }),
      finishStrip(),
      h('main', { class: 'container' },
        h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': total, 'aria-valuenow': history.length },
          h('div', { class: 'progress-bar' }, h('i', { style: { width: Math.round((history.length - 1) / Math.max(1, total) * 100) + '%' } })),
          h('span', null, 'Etapa ' + history.length + ' de ' + total)),
        first ? h('div', { class: 'card intro' },
          h('h2', { class: 'display form-title' }, schema.title),
          h('p', null, schema.description),
          h('p', { class: 'req-note' }, h('span', { class: 'star' }, '*'), ' Indica uma pergunta obrigatória')) : null,
        h('div', { class: 'card section-head' }, h('p', { class: 'sec-kicker' }, 'Seção ' + history.length), h('h2', { class: 'display' }, s.title), s.description ? h('p', null, s.description) : null),
        s.questions.map((q) => questionCard(q)),
        nav,
        h('button', { class: 'link-btn clear', type: 'button', onclick: async () => { if (await ask('Apagar todas as respostas preenchidas até agora?', { ok: 'Apagar', danger: true })) { for (const k of Object.keys(st)) delete st[k]; history = [0]; store.del(DKEY); draw(); } } }, 'Limpar formulário'),
      ),
      pageFooter(),
    );
    root.replaceChildren(page);
    drawNav(nav);
  }

  function drawNav(nav) {
    nav = nav || $('.form-nav');
    const cur = history[history.length - 1];
    const isLast = nextSection(schema, cur, st) === 'submit';
    nav.replaceChildren(
      history.length > 1 ? h('button', { class: 'btn ghost', type: 'button', onclick: back, disabled: busy }, '← Voltar') : h('span'),
      h('button', { class: 'btn primary', type: 'button', onclick: next, disabled: busy }, busy ? 'Aguarde…' : isLast ? 'Enviar respostas' : 'Próxima →'),
    );
  }

  function changed(q) { persist(); if (q.type === 'single' && q.branching) { drawNav(); refreshProgress(); } clearErr(q); }
  function refreshProgress() { const total = predictedLength(); const p = $('.progress'); if (!p) return; p.querySelector('span').textContent = 'Etapa ' + history.length + ' de ' + total; p.querySelector('i').style.width = Math.round((history.length - 1) / Math.max(1, total) * 100) + '%'; }
  function clearErr(q) { const c = $('#q-' + q.id); if (c) { c.classList.remove('has-err'); c.querySelector('.err').textContent = ''; } }

  function questionCard(q) {
    const id = 'q-' + q.id;
    const card = h('fieldset', { class: 'card q', id },
      h('legend', { class: 'q-title' }, q.title, q.required ? h('span', { class: 'star', 'aria-label': 'obrigatória' }, ' *') : null),
      q.description ? h('p', { class: 'q-desc' }, q.description) : null,
      q.type === 'multi' && q.max ? h('p', { class: 'q-hint' }, 'Selecione até ' + q.max + (q.max > 1 ? ' opções' : ' opção')) : null,
      inputFor(q),
      h('p', { class: 'err', role: 'alert' }),
    );
    return card;
  }

  function inputFor(q) {
    const name = 'f-' + q.id;
    if (q.type === 'text' || q.type === 'email') {
      return h('input', { class: 'txt', type: q.type === 'email' ? 'email' : 'text', name, value: st[q.id] || '', placeholder: q.type === 'email' ? 'seuemail@exemplo.com' : 'Sua resposta', autocomplete: q.type === 'email' ? 'email' : 'off', inputmode: q.type === 'email' ? 'email' : null, oninput: (e) => { st[q.id] = e.target.value; changed(q); } });
    }
    if (q.type === 'paragraph') {
      const ta = h('textarea', { class: 'txt', name, rows: 3, placeholder: 'Sua resposta', oninput: (e) => { st[q.id] = e.target.value; autoGrow(e.target); changed(q); } });
      ta.value = st[q.id] || ''; setTimeout(() => autoGrow(ta), 0); return ta;
    }
    if (q.type === 'single') {
      const wrap = h('div', { class: 'opts', role: 'radiogroup' });
      const opts = q.options.map((o) => ({ value: o.label, label: o.label }));
      for (const o of opts) {
        wrap.append(h('label', { class: 'opt' }, h('input', { type: 'radio', name, value: o.value, checked: st[q.id] === o.value, onchange: () => { st[q.id] = o.value; changed(q); } }), h('span', null, o.label)));
      }
      if (q.other) wrap.append(otherRow(q, 'radio', name));
      if (!q.required) wrap.append(h('button', { type: 'button', class: 'link-btn small', onclick: () => { delete st[q.id]; wrap.querySelectorAll('input[type=radio]').forEach((i) => { i.checked = false; }); changed(q); } }, 'Limpar seleção'));
      return wrap;
    }
    if (q.type === 'multi') {
      const wrap = h('div', { class: 'opts' });
      const sel = () => (Array.isArray(st[q.id]) ? st[q.id] : (st[q.id] = []));
      const sync = () => {
        const s = sel(); const full = q.max && s.length >= q.max;
        wrap.querySelectorAll('input[type=checkbox]').forEach((i) => { i.checked = s.includes(i.value); i.disabled = !!full && !i.checked; i.closest('.opt').classList.toggle('dis', i.disabled); });
      };
      const toggle = (val, on, exclusive) => {
        let s = sel().filter((x) => x !== val);
        if (on) {
          if (exclusive) s = [];
          else { const ex = new Set(q.options.filter((o) => o.exclusive).map((o) => o.label)); s = s.filter((x) => !ex.has(x)); }
          s.push(val);
        }
        st[q.id] = s; sync(); changed(q);
      };
      for (const o of q.options) wrap.append(h('label', { class: 'opt' }, h('input', { type: 'checkbox', name, value: o.label, onchange: (e) => toggle(o.label, e.target.checked, o.exclusive) }), h('span', null, o.label)));
      if (q.other) wrap.append(otherRow(q, 'checkbox', name, toggle));
      setTimeout(sync, 0);
      return wrap;
    }
    if (q.type === 'scale' || q.type === 'nps') {
      const { min, max, minLabel, maxLabel } = q.scale;
      const wrap = h('div', { class: 'scale' + (q.type === 'nps' ? ' nps' : '') });
      const pills = h('div', { class: 'pills', role: 'radiogroup', style: { gridTemplateColumns: `repeat(${max - min + 1}, minmax(0, 1fr))` } });
      for (let v = min; v <= max; v++) pills.append(h('label', { class: 'pill' }, h('input', { type: 'radio', name, value: v, checked: st[q.id] === v, onchange: () => { st[q.id] = v; changed(q); } }), h('span', null, String(v))));
      wrap.append(pills, h('div', { class: 'scale-labels' }, h('span', null, min + ' = ' + (minLabel || '')), h('span', null, max + ' = ' + (maxLabel || ''))));
      return wrap;
    }
    if (q.type === 'grid') {
      const wrap = h('div', { class: 'grid-q' });
      const cur = st[q.id] && typeof st[q.id] === 'object' ? st[q.id] : (st[q.id] = {});
      q.rows.forEach((r, ri) => {
        const rn = name + '-r' + ri;
        wrap.append(h('div', { class: 'grid-row', role: 'radiogroup', 'aria-label': r.label },
          h('p', { class: 'grid-label' }, r.label),
          h('div', { class: 'grid-opts' }, q.cols.map((c) => h('label', { class: 'gopt' }, h('input', { type: 'radio', name: rn, value: c.label, checked: cur[r.label] === c.label, onchange: () => { cur[r.label] = c.label; st[q.id] = cur; changed(q); markRow(); } }), h('span', null, c.label))))));
      });
      function markRow() { wrap.querySelectorAll('.grid-row').forEach((row, i) => row.classList.toggle('done', !!cur[q.rows[i].label])); }
      setTimeout(markRow, 0);
      return wrap;
    }
    return h('p', null, 'Tipo de pergunta desconhecido.');
  }

  function otherRow(q, kind, name, toggle) {
    const isOn = () => kind === 'radio' ? st[q.id] === OTHER : (Array.isArray(st[q.id]) && st[q.id].includes(OTHER));
    const input = h('input', { type: kind, name, value: OTHER, checked: isOn(), onchange: (e) => { if (kind === 'radio') { st[q.id] = OTHER; changed(q); } else toggle(OTHER, e.target.checked, false); } });
    const txt = h('input', { class: 'txt other-txt', type: 'text', placeholder: 'Qual?', value: st[q.id + '::other'] || '', 'aria-label': 'Outro, especifique',
      oninput: (e) => {
        st[q.id + '::other'] = e.target.value;
        if (e.target.value && !isOn()) { if (kind === 'radio') { st[q.id] = OTHER; input.checked = true; } else { toggle(OTHER, true, false); } }
        changed(q);
      } });
    return h('div', { class: 'opt other' }, h('label', { class: 'other-lbl' }, input, h('span', null, 'Outro:')), txt);
  }

  function validate(s) {
    let firstBad = null;
    for (const q of s.questions) {
      let msg = '';
      const v = finalValue(q, st);
      if (q.type === 'grid') {
        const g = st[q.id] || {}; const missing = q.rows.filter((r) => !g[r.label]).length;
        if (q.required && missing) msg = missing === q.rows.length ? 'Esta pergunta é obrigatória.' : 'Responda todas as linhas (faltam ' + missing + ').';
      } else if (q.required && v === undefined) msg = 'Esta pergunta é obrigatória.';
      if (!msg && q.type === 'email' && v !== undefined && !EMAIL_RE.test(v)) msg = 'Digite um email válido (ex.: nome@dominio.com).';
      if (!msg && (q.type === 'single' || q.type === 'multi')) {
        const otherOn = q.type === 'single' ? st[q.id] === OTHER : (Array.isArray(st[q.id]) && st[q.id].includes(OTHER));
        if (otherOn && !(st[q.id + '::other'] || '').trim()) msg = 'Descreva a opção "Outro".';
      }
      if (!msg && q.type === 'multi' && q.max && Array.isArray(v) && v.length > q.max) msg = 'Selecione no máximo ' + q.max + '.';
      const card = $('#q-' + q.id);
      if (card) { card.classList.toggle('has-err', !!msg); card.querySelector('.err').textContent = msg; }
      if (msg && !firstBad) firstBad = card;
    }
    if (firstBad) { firstBad.scrollIntoView({ behavior: 'smooth', block: 'center' }); const f = firstBad.querySelector('input,textarea'); if (f) setTimeout(() => f.focus({ preventScroll: true }), 350); }
    return !firstBad;
  }

  function back() { if (history.length > 1) { history.pop(); persist(); draw(); window.scrollTo({ top: 0 }); } }

  async function next() {
    if (busy) return;
    const cur = history[history.length - 1]; const s = secs[cur];
    if (!validate(s)) return;
    const eq = s.questions.find((q) => q.type === 'email');
    if (eq) {
      busy = true; drawNav();
      try {
        const r = await API.checkEmail(formId, finalValue(eq, st));
        busy = false;
        const msgs = { not_allowed: 'Este email não está na lista de participantes desta pesquisa. Use o email cadastrado na sua conta B4You.', duplicate: 'Já recebemos uma resposta com este email. Obrigado por participar!', invalid: 'Digite um email válido.' };
        if (r === 'closed') return renderMessage(root, 'Pesquisa encerrada', 'Este formulário não está mais aceitando respostas.', 'nocorre.png');
        if (msgs[r]) { const c = $('#q-' + eq.id); c.classList.add('has-err'); c.querySelector('.err').textContent = msgs[r]; c.scrollIntoView({ behavior: 'smooth', block: 'center' }); drawNav(); return; }
      } catch (e) { busy = false; drawNav(); toast(e.message, 'bad'); return; }
    }
    const nx = nextSection(schema, cur, st);
    if (nx === 'submit') return submit();
    history.push(nx); persist(); draw(); window.scrollTo({ top: 0 });
  }

  async function submit() {
    busy = true; drawNav();
    const answers = {}; const path = history.map((i) => secs[i].id);
    for (const i of history) for (const q of secs[i].questions) { const v = finalValue(q, st); if (v !== undefined) answers[q.id] = v; }
    const email = emailQ ? String(answers[emailQ.id] || '').trim().toLowerCase() : '';
    try {
      await API.submit(formId, email, answers, path);
      store.del(DKEY);
      root.replaceChildren(h('div', { class: 'page' },
        heroBlock({ compact: true }), finishStrip(),
        h('main', { class: 'container' }, h('div', { class: 'card done' },
          h('img', { class: 'done-img', src: ASSET('nocorre.png'), alt: 'No corre' }),
          h('h2', { class: 'display' }, 'Você cruzou a linha de chegada!'),
          h('p', null, (schema.settings && schema.settings.confirmation) || 'Resposta registrada. Obrigado!'),
          h('img', { class: 'done-track', src: ASSET('track.png'), alt: '' }))),
        pageFooter()));
      window.scrollTo({ top: 0 });
    } catch (e) {
      busy = false; drawNav();
      const m = { DUPLICATE: 'Já recebemos uma resposta com este email. Obrigado!', NOT_ALLOWED: 'Este email não está na lista de participantes desta pesquisa.', FORM_CLOSED: 'A pesquisa foi encerrada e não aceita mais respostas.', INVALID_EMAIL: 'O email informado é inválido. Volte à primeira etapa e corrija.' };
      toast(m[e.code] || ('Não foi possível enviar: ' + e.message + ' Suas respostas continuam salvas neste aparelho; tente de novo.'), 'bad');
    }
  }

  draw();
}

function autoGrow(t) { t.style.height = 'auto'; t.style.height = Math.min(600, t.scrollHeight + 2) + 'px'; }
