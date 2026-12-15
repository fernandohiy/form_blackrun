// Gera site/index.html (arquivo único, com imagens e fontes embutidas) e supabase/schema.sql
// Uso: node build.mjs   (Node 18+, sem dependências)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const mime = { png: 'image/png', webp: 'image/webp', woff: 'font/woff' };
const data = (f) => `data:${mime[f.split('.').pop()]};base64,` + fs.readFileSync(path.join(ROOT, 'assets', f)).toString('base64');

const imgs = ['runner.webp', 'halftone.webp', 'logo-v-grad.png', 'wordmark-white.png', 'wordmark-grad.png', 'buddy.png', 'four-grad.png', 'nocorre.png', 'track.png'];
const assets = Object.fromEntries(imgs.map((f) => [f, data(f)]));
const css = read('src/styles.css')
  .replace('__FONT_BOLD__', data('anisette-bold.woff'))
  .replace('__FONT_THIN__', data('anisette-thin.woff'))
  .replace('__FINISH__', data('finish.png'))
  .replace('__FUNDO__', data('fundo.webp'));
const order = ['schema.js', 'core.js', 'backend.js', 'xlsx.js', 'summary.js', 'form.js', 'admin.js', 'main.js'];
const js = order.map((f) => `/* ---- ${f} ---- */\n` + read('src/' + f)).join('\n');

const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#050607">
<title>Pesquisa pós-campanha | Black Run B4You</title>
<link rel="icon" href="${assets['buddy.png']}">
<!-- Configuração do Supabase. Sem este arquivo (ou com valores vazios) o site roda em modo demonstração. -->
<script src="config.js"></script>
<style>${css}</style>
</head>
<body>
<div id="app"></div>
<noscript>Ative o JavaScript para responder a pesquisa.</noscript>
<script>window.BR_ASSETS = ${JSON.stringify(assets)};</script>
<script>
${js}
</script>
</body>
</html>
`;
fs.mkdirSync(path.join(ROOT, 'site'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'site/index.html'), html);

// config.js só é criado se ainda não existir (nunca sobrescreve a configuração real)
const cfgPath = path.join(ROOT, 'site/config.js');
if (!fs.existsSync(cfgPath)) {
  fs.writeFileSync(cfgPath, `/* Configuração do Supabase: Project Settings → API Keys.
   Use a URL do projeto e a chave PUBLICÁVEL (sb_publishable_...) ou "anon public".
   NUNCA coloque aqui a chave secret / service_role.
   Valores vazios = modo demonstração (dados salvos só no navegador). */
window.BR_CONFIG = {
  supabaseUrl: '',
  supabaseKey: '',
};
`);
}

// SQL do banco, com os formulários iniciais gerados a partir de src/schema.js
const ctx = {}; vm.createContext(ctx); vm.runInContext(read('src/schema.js') + ';this.F = DEFAULT_FORMS;', ctx);
const json = { c: JSON.stringify(ctx.F.creators), p: JSON.stringify(ctx.F.produtores) };
if ((json.c + json.p).includes('$json$')) throw new Error('O texto do formulário não pode conter "$json$".');
const sql = read('supabase/schema.template.sql').replace('__CREATORS__', json.c).replace('__PRODUTORES__', json.p);
fs.writeFileSync(path.join(ROOT, 'supabase/schema.sql'), sql);

console.log('site/index.html  ' + (fs.statSync(path.join(ROOT, 'site/index.html')).size / 1024).toFixed(0) + ' KB');
console.log('supabase/schema.sql gerado');
