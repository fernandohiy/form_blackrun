/* ================= Agregação das respostas (resumo + exportação) ================= */
function summarize(q, responses) {
  const sec = q._section;
  const seen = responses.filter((r) => !Array.isArray(r.path) || r.path.includes(sec.id)).length;
  const vals = responses.map((r) => ({ v: r.answers ? r.answers[q.id] : undefined, r })).filter((x) => x.v !== undefined && x.v !== null && x.v !== '');
  const out = { q, seen, answered: vals.length };
  if (q.type === 'single' || q.type === 'multi') {
    const counts = new Map(q.options.map((o) => [o.label, 0]));
    const others = []; let otherCount = 0; const legacy = new Map();
    for (const { v, r } of vals) {
      const list = Array.isArray(v) ? v : [v];
      for (const item of list) {
        const s = String(item);
        if (counts.has(s)) counts.set(s, counts.get(s) + 1);
        else if (s.startsWith('Outro: ') || s === 'Outro') { otherCount++; const t = s.slice(7).trim(); if (t) others.push({ text: t, at: r.created_at }); }
        else legacy.set(s, (legacy.get(s) || 0) + 1);
      }
    }
    out.rows = [...counts].map(([label, count]) => ({ label, count }));
    for (const [label, count] of legacy) out.rows.push({ label, count, legacy: true });
    if (q.other || otherCount) out.rows.push({ label: 'Outro', count: otherCount, other: true });
    out.others = others;
    return out;
  }
  if (q.type === 'scale' || q.type === 'nps') {
    const { min, max } = q.scale; const dist = {}; let sum = 0; let n = 0;
    for (let i = min; i <= max; i++) dist[i] = 0;
    for (const { v } of vals) { const x = Number(v); if (!isNaN(x)) { dist[x] = (dist[x] || 0) + 1; sum += x; n++; } }
    out.dist = dist; out.mean = n ? sum / n : null;
    if (q.type === 'nps') {
      let p = 0, d = 0, pa = 0; for (const { v } of vals) { const x = Number(v); if (x >= 9) p++; else if (x >= 7) pa++; else d++; }
      out.nps = n ? Math.round(((p - d) / n) * 100) : null; out.prom = p; out.pass = pa; out.detr = d;
    }
    return out;
  }
  if (q.type === 'grid') {
    out.matrix = q.rows.map((row) => ({ label: row.label, cells: q.cols.map((c) => ({ label: c.label, count: vals.filter(({ v }) => v && v[row.label] === c.label).length })) }));
    return out;
  }
  out.texts = vals.map(({ v, r }) => ({ text: String(v), at: r.created_at, email: r.email })).reverse();
  return out;
}

function pct(n, d) { return d ? Math.round((n / d) * 1000) / 10 : 0; }
function fmtPct(n, d) { return (d ? pct(n, d) : 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%'; }

/* ---------- Exportação Excel ---------- */
function buildExportSheets(formId, schema, responses) {
  const label = FORM_LINKS[formId] || formId;
  const qs = allQuestions(schema);
  const identity = qs.find((q) => q.type === 'email');
  const cols = [
    { h: 'Data/hora', w: 17, get: (r) => XLSX_MINI.excelDate(r.created_at) },
    { h: 'Email', w: 32, get: (r) => r.email },
  ];
  const known = new Set();
  for (const q of qs) {
    known.add(q.id);
    if (identity && q.id === identity.id) continue;
    if (q.type === 'grid') {
      for (const row of q.rows) cols.push({ h: qLabel(q) + ' [' + row.label + ']', w: 30, get: (r) => (r.answers[q.id] || {})[row.label] });
    } else if (q.type === 'multi') cols.push({ h: qLabel(q), w: 40, get: (r) => Array.isArray(r.answers[q.id]) ? r.answers[q.id].join('; ') : r.answers[q.id] });
    else cols.push({ h: qLabel(q), w: q.type === 'scale' || q.type === 'nps' ? 14 : q.type === 'paragraph' ? 50 : 32, get: (r) => r.answers[q.id] });
  }
  const extra = new Set(); for (const r of responses) for (const k of Object.keys(r.answers || {})) if (!known.has(k)) extra.add(k);
  for (const k of extra) cols.push({ h: k + ' (pergunta removida)', w: 28, get: (r) => { const v = r.answers[k]; return Array.isArray(v) ? v.join('; ') : (v && typeof v === 'object' ? JSON.stringify(v) : v); } });
  cols.push({ h: 'Seções percorridas', w: 28, get: (r) => Array.isArray(r.path) ? r.path.map((id) => { const i = schema.sections.findIndex((s) => s.id === id); return i >= 0 ? (i + 1) + '. ' + schema.sections[i].title : id; }).join(' → ') : '' });
  cols.push({ h: 'ID da resposta', w: 38, get: (r) => r.id });
  const rows = [cols.map((c) => c.h)];
  for (const r of responses) rows.push(cols.map((c) => { const v = c.get(r); return v === undefined ? '' : v; }));

  const sum = [['Pergunta', 'Opção / item', 'Respostas', '% de quem respondeu', 'Viram a pergunta']];
  for (const q of qs) {
    if (identity && q.id === identity.id) continue;
    const s = summarize(q, responses); const title = qLabel(q);
    if (s.rows) { for (const row of s.rows) sum.push([title, row.label + (row.legacy ? ' (opção antiga)' : ''), row.count, (s.answered ? row.count / s.answered : 0), s.seen]); }
    else if (s.dist) {
      for (const [k, v] of Object.entries(s.dist)) sum.push([title, String(k), v, (s.answered ? v / s.answered : 0), s.seen]);
      sum.push([title, 'Média', s.mean === null ? '' : Math.round(s.mean * 100) / 100, '', s.seen]);
      if (q.type === 'nps') sum.push([title, 'NPS (promotores − detratores)', s.nps === null ? '' : s.nps, '', s.seen]);
    } else if (s.matrix) { for (const row of s.matrix) for (const c of row.cells) sum.push([title, row.label + ' → ' + c.label, c.count, (s.answered ? c.count / s.answered : 0), s.seen]); }
    else sum.push([title, 'Respostas em texto', s.answered, '', s.seen]);
  }
  return [
    { name: 'Respostas ' + label, rows, widths: cols.map((c) => c.w) },
    { name: 'Resumo ' + label, rows: sum, widths: [60, 50, 12, 18, 16], pctCol: 3 },
  ];
}
