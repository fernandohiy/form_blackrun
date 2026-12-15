# Pesquisa pós-campanha Black Run · B4You

Site estático com os dois formulários pós-campanha (**Creators** e **Produtores**), um painel de administrador para editar as perguntas, um resumo das respostas no estilo do Google Forms e exportação para Excel. As respostas ficam no **Supabase** (Postgres com RLS). O front é **HTML/CSS/JS puro**, sem framework e sem dependências.

| Rota | Para quem |
|---|---|
| `/#f=creators` | Formulário de creators (afiliados) |
| `/#f=produtores` | Formulário de produtores |
| `/#f=creators&email=pessoa@x.com` | Link com o email pré-preenchido, para disparo por CRM |
| `/#admin` | Painel do administrador (login do Supabase Auth) |
| `/` | Página de escolha entre os dois formulários |

---

## Estrutura

```
site/                  ← o que vai para o servidor (pasta publicada)
  index.html           ← gerado pelo build: app inteiro, com imagens e fontes embutidas
  config.js            ← URL e chave pública do Supabase (editar no deploy)
src/                   ← código-fonte
  schema.js            ← estrutura inicial dos formulários (usada só para criar o banco)
  core.js              ← utilitários de interface
  backend.js           ← cliente REST do Supabase + modo demonstração (localStorage)
  form.js              ← formulário do participante (seções, ramificação, validação, rascunho)
  admin.js             ← painel: editor, respostas, configurações, exportação
  summary.js           ← agregação das respostas e montagem das planilhas
  xlsx.js              ← gerador de .xlsx sem dependências
  main.js              ← roteamento por hash
  styles.css
assets/                ← logos, fontes e imagens da identidade Black Run
supabase/
  schema.template.sql  ← tabelas, funções e políticas RLS
  schema.sql           ← gerado pelo build (template + formulários iniciais)
build.mjs              ← gera site/index.html e supabase/schema.sql
.github/workflows/pages.yml  ← deploy opcional no GitHub Pages
```

O `site/index.html` já vem gerado no repositório, então dá para publicar sem rodar nada. Só é preciso rodar o build depois de alterar `src/` ou `assets/`:

```bash
node build.mjs      # Node 18+, sem npm install
```

O build **nunca sobrescreve** um `site/config.js` que já exista.

---

## 1. Banco de dados (Supabase)

1. Crie um projeto em https://supabase.com. A região recomendada é **South America (São Paulo)**.
2. Na **última linha** de `supabase/schema.sql`, troque `SEU_EMAIL@b4you.com.br` pelos emails dos administradores.
3. No **SQL Editor**, cole o arquivo inteiro e clique em **Run**. O script pode ser rodado de novo sem problema: ele não apaga respostas e só insere os formulários que ainda não existem.
4. Em **Authentication → Users → Add user**, crie o login de cada admin com o mesmo email usado no passo 2 e marque *Auto Confirm User*.
5. (Recomendado) Em **Authentication → Sign In / Providers**, desative *Allow new users to sign up*.

Para adicionar um admin depois:

```sql
insert into public.admins (email) values ('novo.admin@b4you.com.br');
```

O usuário também precisa ser criado no Supabase Auth.

### Modelo de segurança

- A chave usada no front é a **publicável/anon**, que é pública por design. **Nunca** use a `service_role`/secret no site.
- `forms`: qualquer pessoa lê a estrutura do formulário; só admin edita. O controle de concorrência usa a coluna `version`.
- `responses`: o envio acontece **apenas** pela função `submit_response`, que roda como `security definer`. Ela valida se o formulário está aberto, se o email é válido, se a pessoa já respondeu (1 por email) e, opcionalmente, se o email está na lista de autorizados. Leitura e exclusão são só para admin.
- `allowlist`: emails autorizados por formulário, gerenciados pelo painel através de `set_allowlist`.
- `admins`: a função `is_admin()` compara o email do JWT com essa tabela.

As políticas foram testadas para três perfis: participante anônimo (só envia), usuário logado sem permissão (não vê nada) e admin (lê, edita e exclui).

## 2. Configurar o front

Edite `site/config.js` com os dados de **Project Settings → API Keys**:

```js
window.BR_CONFIG = {
  supabaseUrl: 'https://xxxxxxxx.supabase.co',
  supabaseKey: 'sb_publishable_xxxxxxxxxxxx', // ou a chave "anon public" em projetos antigos
};
```

Com os valores vazios, o site roda em **modo demonstração**: tudo funciona, mas os dados ficam no `localStorage` e a senha do painel é `blackrun`.

## 3. Publicar no domínio da empresa

O conteúdo de `site/` são arquivos estáticos (`index.html` + `config.js`). Não precisa de backend próprio, nem de rewrites ou SPA fallback, porque as rotas usam hash. Algumas opções:

**A) Servidor ou CDN que a empresa já usa** (Nginx, S3 + CloudFront, Cloudflare etc.): copie a pasta `site/` para um subdomínio, por exemplo `pesquisa.b4you.com.br`.

**B) Netlify, Vercel ou Cloudflare Pages ligados a este repositório**:
- Build command: `node build.mjs` (ou nenhum, porque `site/` já está commitado)
- Publish/output directory: `site`
- Depois, adicione o domínio próprio no painel do serviço e crie o CNAME no DNS.

**C) GitHub Pages** (o workflow já está em `.github/workflows/pages.yml`):
1. Em *Settings → Pages → Build and deployment*, selecione **Source: GitHub Actions**.
2. Faça um push na `main` para disparar o deploy.
3. Em *Settings → Pages → Custom domain*, informe o domínio e crie no DNS um `CNAME` apontando para `<org>.github.io`.
4. Atenção: GitHub Pages em repositório **privado** exige um plano pago do GitHub (Pro, Team ou Enterprise).

Não é preciso configurar CORS no Supabase, porque a API REST aceita qualquer origem com a chave publicável.

## 4. Antes de divulgar

1. Responda os dois formulários testando os caminhos do Running Club. Em Creators: Sim ou Não. Em Produtores: com pelotão, sem pelotão ou não participou.
2. No `/#admin`, confira o resumo e exporte o Excel.
3. Exclua as respostas de teste em *Respostas → Individual*.
4. Se quiser restringir quem responde, ligue *Configurações → Só emails autorizados* e cole a lista de emails.

---

## Funcionamento

- **Ramificação no estilo do Google Forms**: cada seção tem um destino ("próxima", "ir para a seção X" ou "enviar"), e perguntas de escolha única podem mudar o destino conforme a opção escolhida. Na hora do envio, entram só as respostas das seções que a pessoa realmente percorreu (`responses.path`).
- **Editar com a coleta em andamento**: as respostas são guardadas pelo `id` da pergunta e pelo texto da opção. Renomear uma opção no meio da coleta separa as contagens no resumo ("opção antiga"). Perguntas excluídas continuam aparecendo no Excel como *(pergunta removida)*.
- **Exportação**: o `.xlsx` é gerado no navegador e tem uma aba de respostas (uma linha por resposta, com datas no fuso de São Paulo) e uma aba de resumo.
- **Paginação**: o painel lê as respostas em blocos de 1000 (`limit`/`offset`). Foi testado com mais de 2.300 respostas.
- **Plano gratuito do Supabase**: 500 MB de banco, folga de sobra para milhares de respostas. Projetos gratuitos são **pausados depois de 7 dias sem atividade**; os dados ficam preservados e o projeto volta com *Restore* no painel. Exporte o Excel ao final da pesquisa.
- **Fontes**: o site usa a Anisette (pacote de identidade visual). A Termina do pacote é uma versão de teste sem acentos e não foi usada.
