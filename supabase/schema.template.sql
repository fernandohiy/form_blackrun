-- =====================================================================
--  Black Run · Pesquisa pós-campanha — banco de dados (Supabase)
--  Cole este arquivo inteiro em: Supabase → SQL Editor → New query → Run
--  Pode rodar de novo sem perder respostas (o seed só cria o que falta).
-- =====================================================================

-- 1) Tabelas ------------------------------------------------------------
create table if not exists public.forms (
  id          text primary key,              -- 'creators' | 'produtores'
  schema      jsonb not null,                -- perguntas, seções, ramificações e configurações
  accepting   boolean not null default true, -- aceitando respostas?
  version     integer not null default 1,    -- controle de edição simultânea
  updated_at  timestamptz not null default now()
);

create table if not exists public.responses (
  id          uuid primary key default gen_random_uuid(),
  form_id     text not null references public.forms(id) on delete cascade,
  email       text not null,
  answers     jsonb not null,
  path        jsonb,                          -- seções percorridas
  created_at  timestamptz not null default now()
);
create index if not exists responses_form_created_idx on public.responses (form_id, created_at);
create index if not exists responses_form_email_idx   on public.responses (form_id, email);

create table if not exists public.allowlist (   -- emails autorizados (opcional, por formulário)
  form_id text not null references public.forms(id) on delete cascade,
  email   text not null,
  primary key (form_id, email)
);

create table if not exists public.admins (      -- quem pode editar e ver respostas
  email text primary key
);

-- 2) Funções --------------------------------------------------------------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.admins
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

create or replace function public.check_email(p_form text, p_email text) returns text
language plpgsql stable security definer set search_path = public as $$
declare f public.forms; e text := lower(trim(coalesce(p_email, '')));
begin
  select * into f from public.forms where id = p_form;
  if not found then return 'not_found'; end if;
  if not f.accepting then return 'closed'; end if;
  if e !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then return 'invalid'; end if;
  if coalesce((f.schema -> 'settings' ->> 'restrictToList')::boolean, false)
     and not exists (select 1 from public.allowlist a where a.form_id = p_form and a.email = e) then
    return 'not_allowed';
  end if;
  if coalesce((f.schema -> 'settings' ->> 'onePerEmail')::boolean, false)
     and exists (select 1 from public.responses r where r.form_id = p_form and r.email = e) then
    return 'duplicate';
  end if;
  return 'ok';
end $$;

create or replace function public.submit_response(p_form text, p_email text, p_answers jsonb, p_path jsonb)
returns uuid language plpgsql volatile security definer set search_path = public as $$
declare st text; rid uuid; e text := lower(trim(coalesce(p_email, '')));
begin
  if jsonb_typeof(p_answers) is distinct from 'object' or pg_column_size(p_answers) > 200000 then
    raise exception 'TOO_LARGE';
  end if;
  -- trava por email para evitar envio duplo simultâneo
  perform pg_advisory_xact_lock(hashtext(p_form || ':' || e));
  st := public.check_email(p_form, e);
  if st = 'not_found'   then raise exception 'FORM_NOT_FOUND'; end if;
  if st = 'closed'      then raise exception 'FORM_CLOSED'; end if;
  if st = 'invalid'     then raise exception 'INVALID_EMAIL'; end if;
  if st = 'not_allowed' then raise exception 'NOT_ALLOWED'; end if;
  if st = 'duplicate'   then raise exception 'DUPLICATE'; end if;
  insert into public.responses (form_id, email, answers, path)
  values (p_form, e, p_answers, p_path) returning id into rid;
  return rid;
end $$;

create or replace function public.set_allowlist(p_form text, p_emails text[]) returns integer
language plpgsql volatile security definer set search_path = public as $$
declare n integer;
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  delete from public.allowlist where form_id = p_form;
  insert into public.allowlist (form_id, email)
    select distinct p_form, lower(trim(x)) from unnest(p_emails) as x
    where lower(trim(x)) ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$';
  select count(*) into n from public.allowlist where form_id = p_form;
  return n;
end $$;

-- 3) Segurança (RLS) ------------------------------------------------------
alter table public.forms     enable row level security;
alter table public.responses enable row level security;
alter table public.allowlist enable row level security;
alter table public.admins    enable row level security;

drop policy if exists forms_public_read  on public.forms;
drop policy if exists forms_admin_update on public.forms;
drop policy if exists forms_admin_insert on public.forms;
drop policy if exists resp_admin_read    on public.responses;
drop policy if exists resp_admin_delete  on public.responses;
drop policy if exists allow_admin_read   on public.allowlist;
drop policy if exists admins_admin_read  on public.admins;

-- Todos podem LER a estrutura do formulário (para responder)…
create policy forms_public_read  on public.forms for select to anon, authenticated using (true);
-- …mas só administradores podem EDITAR.
create policy forms_admin_update on public.forms for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy forms_admin_insert on public.forms for insert to authenticated with check (public.is_admin());
-- Respostas: ninguém lê ou apaga, exceto administradores. Envio só pela função submit_response.
create policy resp_admin_read    on public.responses for select to authenticated using (public.is_admin());
create policy resp_admin_delete  on public.responses for delete to authenticated using (public.is_admin());
create policy allow_admin_read   on public.allowlist for select to authenticated using (public.is_admin());
create policy admins_admin_read  on public.admins    for select to authenticated using (public.is_admin());

grant usage on schema public to anon, authenticated;
grant select on public.forms to anon, authenticated;
grant insert, update on public.forms to authenticated;
grant select, delete on public.responses to authenticated;
grant select on public.allowlist, public.admins to authenticated;
revoke insert, update on public.responses from anon, authenticated;
revoke truncate on public.forms, public.responses, public.allowlist, public.admins from anon, authenticated;
revoke update, delete on public.forms from anon;
revoke delete on public.responses from anon;
revoke insert, update, delete on public.allowlist from anon, authenticated;
revoke insert, update, delete on public.admins from anon, authenticated;
revoke all on function public.submit_response(text, text, jsonb, jsonb) from public;
revoke all on function public.check_email(text, text) from public;
revoke all on function public.set_allowlist(text, text[]) from public;
revoke all on function public.is_admin() from public;
grant execute on function public.submit_response(text, text, jsonb, jsonb) to anon, authenticated;
grant execute on function public.check_email(text, text) to anon, authenticated;
grant execute on function public.set_allowlist(text, text[]) to authenticated;
grant execute on function public.is_admin() to authenticated;
-- O Supabase concede EXECUTE ao anon por padrão: funções de admin ficam só para usuários logados
revoke execute on function public.is_admin() from anon;
revoke execute on function public.set_allowlist(text, text[]) from anon;

-- 4) Formulários iniciais (estrutura do documento da pesquisa) -----------
insert into public.forms (id, schema) values
  ('creators',   $json$__CREATORS__$json$::jsonb),
  ('produtores', $json$__PRODUTORES__$json$::jsonb)
on conflict (id) do nothing;

-- 5) Administradores -------------------------------------------------------
-- Troque pelos emails de quem vai administrar (o mesmo email usado no login).
insert into public.admins (email) values
  ('SEU_EMAIL@b4you.com.br')
on conflict do nothing;
