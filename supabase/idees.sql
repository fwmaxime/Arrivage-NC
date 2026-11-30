-- Admin > Idées : bloc-notes des idées à faire plus tard, visible uniquement par les administrateurs.
-- À lancer une fois dans Supabase > SQL Editor > New query > Run. Peut être relancé sans risque.
create table if not exists public.admin_ideas (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  body text not null default '' check (char_length(body) <= 20000),
  status text not null default 'later' check (status in ('later', 'doing', 'done')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
alter table public.admin_ideas enable row level security;
drop policy if exists "idees admin lecture" on public.admin_ideas;
drop policy if exists "idees admin ajout" on public.admin_ideas;
drop policy if exists "idees admin modif" on public.admin_ideas;
drop policy if exists "idees admin suppression" on public.admin_ideas;
create policy "idees admin lecture" on public.admin_ideas for select using (public.is_admin());
create policy "idees admin ajout" on public.admin_ideas for insert with check (public.is_admin());
create policy "idees admin modif" on public.admin_ideas for update using (public.is_admin()) with check (public.is_admin());
create policy "idees admin suppression" on public.admin_ideas for delete using (public.is_admin());
revoke all on public.admin_ideas from anon;
grant select, insert, update, delete on public.admin_ideas to authenticated;
