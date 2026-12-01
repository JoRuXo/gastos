-- Tabla `reglas`: reglas de clasificación de cada usuario al importar extractos.
-- "Si el concepto contiene <patron> → categoría <category_id>".
-- Pegar en Supabase → SQL Editor → Run. Se puede ejecutar más de una vez sin problema.

create table if not exists public.reglas (
  user_id     uuid        not null default auth.uid() references auth.users(id) on delete cascade,
  patron      text        not null,
  category_id text        not null,
  updated_at  timestamptz not null default now(),
  primary key (user_id, patron)
);

alter table public.reglas enable row level security;

drop policy if exists "ver propias reglas"    on public.reglas;
drop policy if exists "crear propias reglas"  on public.reglas;
drop policy if exists "editar propias reglas" on public.reglas;
drop policy if exists "borrar propias reglas" on public.reglas;

create policy "ver propias reglas"    on public.reglas for select using ((select auth.uid()) = user_id);
create policy "crear propias reglas"  on public.reglas for insert with check ((select auth.uid()) = user_id);
create policy "editar propias reglas" on public.reglas for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "borrar propias reglas" on public.reglas for delete using ((select auth.uid()) = user_id);
