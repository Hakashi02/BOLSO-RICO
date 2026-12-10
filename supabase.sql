create table if not exists public.moneytrack_dados (
  user_id uuid primary key references auth.users(id) on delete cascade,
  dados jsonb not null default '{"salario": null, "entradas": [], "saidas": [], "despesas": [], "parcelas": []}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.moneytrack_dados enable row level security;

grant select, insert, update on public.moneytrack_dados to authenticated;

-- Cada usuário só pode acessar os próprios dados.
drop policy if exists "Cada usuário lê seus próprios dados"
  on public.moneytrack_dados;
create policy "Cada usuário lê seus próprios dados"
  on public.moneytrack_dados
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Cada usuário cria seus próprios dados"
  on public.moneytrack_dados;
create policy "Cada usuário cria seus próprios dados"
  on public.moneytrack_dados
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Cada usuário atualiza seus próprios dados"
  on public.moneytrack_dados;
create policy "Cada usuário atualiza seus próprios dados"
  on public.moneytrack_dados
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 2. Lista privada de administradores.
-- Não concedemos acesso direto a esta tabela pelo navegador.
create table if not exists public.moneytrack_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.moneytrack_admins enable row level security;

revoke all on table public.moneytrack_admins from anon, authenticated;

-- 3. Função chamada pelo JavaScript usando supabase.rpc().
create or replace function public.is_moneytrack_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.moneytrack_admins as admins
    where admins.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_moneytrack_admin() from public;
grant execute on function public.is_moneytrack_admin() to authenticated;
-- 4. Lista de usuários, visível só para administradores.
create or replace function public.list_moneytrack_users()
returns table (id uuid, email text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select users.id, users.email::text, users.created_at
  from auth.users as users
  where exists (
    select 1
    from public.moneytrack_admins as admins
    where admins.user_id = (select auth.uid())
  )
  order by users.created_at desc;
$$;

revoke all on function public.list_moneytrack_users() from public;
grant execute on function public.list_moneytrack_users() to authenticated;


-- 5. Formato, tamanho e updated_at automaticos.
alter table public.moneytrack_dados
  drop constraint if exists moneytrack_dados_formato;
alter table public.moneytrack_dados
  add constraint moneytrack_dados_formato
  check (jsonb_typeof(dados) = 'object' and pg_column_size(dados) < 1048576);

create or replace function public.moneytrack_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists moneytrack_dados_touch on public.moneytrack_dados;
create trigger moneytrack_dados_touch
  before update on public.moneytrack_dados
  for each row execute function public.moneytrack_touch_updated_at();
