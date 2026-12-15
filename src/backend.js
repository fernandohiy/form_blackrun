/* Camada de dados: Supabase (produção) ou localStorage (modo demonstração) */
const CFG = window.BR_CONFIG || {};
const DEMO = !(CFG.supabaseUrl && CFG.supabaseKey);
const clone = (o) => JSON.parse(JSON.stringify(o));

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return (store._mem[k] !== undefined) ? clone(store._mem[k]) : d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { store._mem[k] = clone(v); } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { delete store._mem[k]; } },
  _mem: {},
};

class ApiError extends Error { constructor(code, msg) { super(msg || code); this.code = code; } }

/* ---------- Supabase via REST (sem bibliotecas externas) ---------- */
function SupabaseBackend() {
  const url = String(CFG.supabaseUrl).replace(/\/+$/, '');
  const key = CFG.supabaseKey;
  const legacyJwt = key.startsWith('eyJ');
  let session = store.get('br_session', null);

  function headers(useSession) {
    const h = { apikey: key, 'Content-Type': 'application/json' };
    if (useSession && session && session.access_token) h.Authorization = 'Bearer ' + session.access_token;
    else if (legacyJwt) h.Authorization = 'Bearer ' + key;
    return h;
  }
  async function refreshIfNeeded() {
    if (!session) return;
    if (session.expires_at && session.expires_at * 1000 > Date.now() + 60000) return;
    const r = await fetch(url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: session.refresh_token }) });
    if (!r.ok) { session = null; store.del('br_session'); throw new ApiError('AUTH', 'Sessão expirada. Entre novamente.'); }
    setSession(await r.json());
  }
  function setSession(j) {
    session = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600), email: (j.user && j.user.email) || (session && session.email) };
    store.set('br_session', session);
  }
  async function call(path, opts) {
    opts = opts || {};
    const useSession = opts.auth !== false;
    if (useSession) { try { await refreshIfNeeded(); } catch (e) { if (opts.requireAuth) throw e; } }
    const h = Object.assign(headers(useSession), opts.headers || {});
    let r;
    try {
      r = await fetch(url + path, { method: opts.method || 'GET', headers: h, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined });
    } catch (e) { throw new ApiError('NETWORK', 'Sem conexão com o servidor. Verifique sua internet e tente de novo.'); }
    const text = await r.text();
    let data = null; try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
    if (!r.ok) {
      const msg = (data && (data.message || data.msg || data.error_description || data.error)) || ('Erro ' + r.status);
      const known = ['FORM_NOT_FOUND', 'FORM_CLOSED', 'INVALID_EMAIL', 'DUPLICATE', 'NOT_ALLOWED', 'TOO_LARGE', 'NOT_ADMIN'];
      const code = known.find((k) => String(msg).includes(k)) || (r.status === 401 || r.status === 403 ? 'AUTH' : 'SERVER');
      throw new ApiError(code, msg);
    }
    return { data, headers: r.headers };
  }
  return {
    demo: false,
    async getForm(id) {
      const { data } = await call('/rest/v1/forms?id=eq.' + encodeURIComponent(id) + '&select=id,schema,accepting,version', { auth: false });
      if (!data || !data.length) throw new ApiError('FORM_NOT_FOUND');
      return data[0];
    },
    async listForms() {
      const { data } = await call('/rest/v1/forms?select=id,schema,accepting,version&order=id');
      return data;
    },
    async saveForm(id, schema, accepting, version) {
      const { data } = await call('/rest/v1/forms?id=eq.' + encodeURIComponent(id) + '&version=eq.' + version, {
        method: 'PATCH', requireAuth: true, headers: { Prefer: 'return=representation' },
        body: { schema, accepting, version: version + 1, updated_at: new Date().toISOString() },
      });
      if (!data || !data.length) throw new ApiError('CONFLICT', 'Outra pessoa salvou este formulário enquanto você editava. Recarregue para ver a versão mais recente.');
      return data[0];
    },
    async checkEmail(formId, email) {
      const { data } = await call('/rest/v1/rpc/check_email', { method: 'POST', auth: false, body: { p_form: formId, p_email: email } });
      return data;
    },
    async submit(formId, email, answers, path) {
      const { data } = await call('/rest/v1/rpc/submit_response', { method: 'POST', auth: false, body: { p_form: formId, p_email: email, p_answers: answers, p_path: path } });
      return data;
    },
    async listResponses(formId) {
      const all = []; const page = 1000;
      for (let from = 0; ; from += page) {
        const { data } = await call('/rest/v1/responses?form_id=eq.' + encodeURIComponent(formId) + '&select=id,email,answers,path,created_at&order=created_at.asc,id.asc&limit=' + page + '&offset=' + from, { requireAuth: true });
        all.push(...data);
        if (data.length < page) break;
      }
      return all;
    },
    async countResponses(formId) {
      const { headers } = await call('/rest/v1/responses?form_id=eq.' + encodeURIComponent(formId) + '&select=id&limit=1', { requireAuth: true, headers: { Prefer: 'count=exact' } });
      const cr = headers.get('content-range') || ''; const n = parseInt(cr.split('/')[1], 10);
      return isNaN(n) ? 0 : n;
    },
    async deleteResponse(id) { await call('/rest/v1/responses?id=eq.' + encodeURIComponent(id), { method: 'DELETE', requireAuth: true }); },
    async getAllowlist(formId) {
      const all = []; const page = 1000;
      for (let from = 0; ; from += page) {
        const { data } = await call('/rest/v1/allowlist?form_id=eq.' + encodeURIComponent(formId) + '&select=email&order=email&limit=' + page + '&offset=' + from, { requireAuth: true });
        all.push(...data.map((r) => r.email));
        if (data.length < page) break;
      }
      return all;
    },
    async setAllowlist(formId, emails) {
      const { data } = await call('/rest/v1/rpc/set_allowlist', { method: 'POST', requireAuth: true, body: { p_form: formId, p_emails: emails } });
      return data;
    },
    async login(email, password) {
      const r = await fetch(url + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) }).catch(() => null);
      if (!r) throw new ApiError('NETWORK', 'Sem conexão com o servidor.');
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new ApiError('AUTH', 'Email ou senha incorretos.');
      setSession(j);
      return session;
    },
    async logout() {
      try { await call('/auth/v1/logout', { method: 'POST' }); } catch (e) { /* ignora */ }
      session = null; store.del('br_session');
    },
    session() { return session; },
    async isAdmin() { const { data } = await call('/rest/v1/rpc/is_admin', { method: 'POST', requireAuth: true, body: {} }); return data === true; },
  };
}

/* ---------- Modo demonstração (localStorage) ---------- */
function DemoBackend() {
  const K = 'br_demo_db_v1';
  function db() {
    let d = store.get(K, null);
    if (!d) {
      d = { forms: {}, responses: [], allow: {} };
      for (const [id, schema] of Object.entries(DEFAULT_FORMS)) d.forms[id] = { id, schema: clone(schema), accepting: true, version: 1 };
      store.set(K, d);
    }
    return d;
  }
  const save = (d) => store.set(K, d);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms || 120));
  let session = store.get('br_demo_session', null);
  const emailOk = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
  function check(d, formId, email) {
    const f = d.forms[formId]; if (!f) return 'not_found';
    if (!f.accepting) return 'closed';
    if (!emailOk(email)) return 'invalid';
    const em = email.trim().toLowerCase();
    if (f.schema.settings && f.schema.settings.restrictToList && !(d.allow[formId] || []).includes(em)) return 'not_allowed';
    if (f.schema.settings && f.schema.settings.onePerEmail && d.responses.some((r) => r.form_id === formId && r.email === em)) return 'duplicate';
    return 'ok';
  }
  const needAuth = () => { if (!session) throw new ApiError('AUTH', 'Entre como administrador.'); };
  return {
    demo: true,
    async getForm(id) { await wait(); const f = db().forms[id]; if (!f) throw new ApiError('FORM_NOT_FOUND'); return clone(f); },
    async listForms() { await wait(); return clone(Object.values(db().forms)); },
    async saveForm(id, schema, accepting, version) {
      needAuth(); await wait(200); const d = db(); const f = d.forms[id];
      if (f.version !== version) throw new ApiError('CONFLICT', 'Outra aba salvou este formulário. Recarregue a página.');
      Object.assign(f, { schema: clone(schema), accepting, version: version + 1 }); save(d); return clone(f);
    },
    async checkEmail(formId, email) { await wait(); return check(db(), formId, email); },
    async submit(formId, email, answers, path) {
      await wait(300); const d = db(); const c = check(d, formId, email);
      const map = { closed: 'FORM_CLOSED', invalid: 'INVALID_EMAIL', not_allowed: 'NOT_ALLOWED', duplicate: 'DUPLICATE', not_found: 'FORM_NOT_FOUND' };
      if (c !== 'ok') throw new ApiError(map[c]);
      const id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      d.responses.push({ id, form_id: formId, email: email.trim().toLowerCase(), answers: clone(answers), path, created_at: new Date().toISOString() });
      save(d); return id;
    },
    async listResponses(formId) { needAuth(); await wait(); return clone(db().responses.filter((r) => r.form_id === formId).sort((a, b) => a.created_at < b.created_at ? -1 : 1)); },
    async countResponses(formId) { needAuth(); return db().responses.filter((r) => r.form_id === formId).length; },
    async deleteResponse(id) { needAuth(); const d = db(); d.responses = d.responses.filter((r) => r.id !== id); save(d); },
    async getAllowlist(formId) { needAuth(); return clone(db().allow[formId] || []); },
    async setAllowlist(formId, emails) { needAuth(); const d = db(); d.allow[formId] = [...new Set(emails.map((e) => e.trim().toLowerCase()).filter(emailOk))].sort(); save(d); return d.allow[formId].length; },
    async login(email, password) {
      await wait(250);
      if (password !== 'blackrun') throw new ApiError('AUTH', 'Senha incorreta. No modo demonstração a senha é "blackrun".');
      session = { email }; store.set('br_demo_session', session); return session;
    },
    async logout() { session = null; store.del('br_demo_session'); },
    session() { return session; },
    async isAdmin() { return !!session; },
    /* exclusivos da demonstração */
    async seed(formId, n) { needAuth(); const d = db(); const f = d.forms[formId]; for (let i = 0; i < n; i++) d.responses.push(fakeResponse(f.schema, formId, i)); save(d); },
    async reset() { store.del(K); },
  };
}

function fakeResponse(schema, formId, i) {
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];
  const answers = {}; const path = []; let idx = 0; let guard = 0;
  while (idx !== 'submit' && guard++ < 50) {
    const s = schema.sections[idx]; path.push(s.id);
    for (const q of s.questions) {
      if (!q.required && Math.random() < 0.35) continue;
      if (q.type === 'email') answers[q.id] = 'demo' + (i + 1) + '.' + Math.random().toString(36).slice(2, 6) + '@exemplo.com';
      else if (q.type === 'text') answers[q.id] = rnd(['Marca Aurora', 'Fit Lab', 'Casa Verde', 'Studio Run', 'Bela Pele']);
      else if (q.type === 'paragraph') answers[q.id] = rnd(['Prêmios mais frequentes ajudariam.', 'Gostei muito do ranking por pelotão!', 'A meta ficou alta para o meu tamanho.', 'Mais materiais prontos, por favor.', 'Viagem!']);
      else if (q.type === 'single') answers[q.id] = Math.random() < 0.06 && q.other ? 'Outro: ' + rnd(['Indicação', 'Parceria nova']) : rnd(q.options).label;
      else if (q.type === 'multi') {
        const pool = q.options.filter((o) => !o.exclusive); const k = 1 + Math.floor(Math.random() * Math.min(q.max || 3, pool.length));
        const pick = [...pool].sort(() => Math.random() - 0.5).slice(0, k).map((o) => o.label);
        answers[q.id] = pick.length ? pick : [q.options[0].label];
      } else if (q.type === 'scale' || q.type === 'nps') {
        const lo = q.scale.min, hi = q.scale.max; const bias = Math.random() < 0.7 ? 0.65 : 0.2;
        answers[q.id] = Math.max(lo, Math.min(hi, Math.round(lo + (hi - lo) * (bias + (Math.random() - 0.5) * 0.6))));
      } else if (q.type === 'grid') { const g = {}; q.rows.forEach((r) => { g[r.label] = rnd(q.cols).label; }); answers[q.id] = g; }
    }
    idx = nextSection(schema, idx, answers);
  }
  const t = Date.now() - Math.floor(Math.random() * 4.5 * 86400000);
  const email = String(answers.email || ('demo' + i + '@exemplo.com')).toLowerCase();
  return { id: 'r' + t.toString(36) + i, form_id: formId, email, answers, path, created_at: new Date(t).toISOString() };
}

/* Próxima seção, com ramificação no estilo Google Forms */
function nextSection(schema, idx, answers) {
  const secs = schema.sections; const s = secs[idx]; let target = null;
  for (const q of s.questions) {
    if (q.type !== 'single' || !q.branching) continue;
    const v = answers[q.id]; const opt = (q.options || []).find((o) => o.label === v);
    if (opt && opt.goTo && opt.goTo !== 'next') target = opt.goTo;
  }
  if (!target) target = s.next || 'next';
  if (target === 'submit') return 'submit';
  if (target !== 'next') { const j = secs.findIndex((x) => x.id === target); if (j >= 0) return j; }
  return idx + 1 < secs.length ? idx + 1 : 'submit';
}

const API = DEMO ? DemoBackend() : SupabaseBackend();
