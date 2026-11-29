-- =====================================================================
-- ARRIVAGE : « Toujours dispo ? » (retours des clients après leur passage en magasin) — 29/11/2026
-- À coller dans Supabase > SQL Editor > New query, puis « Run ». Peut être relancé sans risque
-- (aucune donnée n'est supprimée). À relancer après chaque exécution de schema.sql.
--
-- Fonctionnement :
--   - un client connecté, passé au magasin, indique sur la fiche produit : « il en reste »,
--     « il n'y en a plus » ou « le prix est faux » (avec le prix vu en rayon, facultatif) ;
--   - anti-abus : un seul retour par client, par produit et par jour (le renvoyer le même jour
--     le remplace), 20 retours au maximum par compte et par jour, pas de retour sur son propre
--     commerce, ni sur un produit non publié, ni depuis un compte bloqué ;
--   - le commerçant (propriétaire, gérant ou vendeur) voit les retours sur ses produits, sans le
--     nom des clients, et les marque comme traités ;
--   - tout le monde voit un résumé anonyme sur la fiche (fonction product_check_summary) : seuls
--     les retours des 3 derniers jours et postérieurs à la dernière mise à jour du commerçant comptent ;
--   - les admins voient tout et peuvent supprimer un retour abusif.
-- =====================================================================

create table if not exists public.product_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_id text not null references public.products(id) on delete cascade,
  merchant_id text not null default '',
  kind text not null check (kind in ('in', 'out', 'price')),
  seen_price integer check (seen_price is null or (seen_price > 0 and seen_price <= 100000000)),
  status text not null default 'open' check (status in ('open', 'done')),
  day date not null default ((now() at time zone 'Pacific/Noumea')::date),
  created_at timestamptz not null default now(),
  handled_at timestamptz
);
create unique index if not exists product_checks_one_per_day on public.product_checks (user_id, product_id, day);
create index if not exists product_checks_product on public.product_checks (product_id, created_at desc);
create index if not exists product_checks_merchant on public.product_checks (merchant_id, status, created_at desc);

-- Le client ne peut ni changer d'auteur, ni antidater, ni viser un produit non publié ou son propre commerce.
-- Le commerçant ne peut changer que le statut (traité / à traiter).
create or replace function public.guard_product_check() returns trigger
language plpgsql security definer set search_path = public as $$
declare mid text; pstate text;
begin
  if tg_op = 'INSERT' then
    select p.merchant_id, p.state into mid, pstate from products p where p.id = new.product_id;
    -- Admin (tests, corrections) : pas de restriction, mais le retour est rattaché au bon commerce
    if public.is_admin() then
      new.merchant_id := coalesce(mid, new.merchant_id);
      if new.user_id is null then new.user_id := auth.uid(); end if;
      return new;
    end if;
    if mid is null or pstate <> 'published' or not public.merchant_active(mid) then
      raise exception 'produit indisponible' using errcode = '42501';
    end if;
    if public.owns_merchant(mid) or public.staff_role(mid) is not null then
      raise exception 'propre commerce' using errcode = '42501';
    end if;
    new.user_id := auth.uid(); new.merchant_id := mid; new.created_at := now();
    new.day := (now() at time zone 'Pacific/Noumea')::date;
    new.status := 'open'; new.handled_at := null;
    if new.kind <> 'price' then new.seen_price := null; end if;
    return new;
  end if;
  -- UPDATE
  if public.is_admin() then return new; end if;
  new.id := old.id; new.user_id := old.user_id; new.product_id := old.product_id;
  new.merchant_id := old.merchant_id; new.day := old.day;
  if old.user_id = auth.uid() then
    -- le client change d'avis le même jour : nouveau retour, à traiter
    new.created_at := now(); new.status := 'open'; new.handled_at := null;
    if new.kind <> 'price' then new.seen_price := null; end if;
  else
    new.kind := old.kind; new.seen_price := old.seen_price; new.created_at := old.created_at;
    new.handled_at := case when new.status = 'done' then now() else null end;
  end if;
  return new;
end $$;
drop trigger if exists guard on public.product_checks;
create trigger guard before insert or update on public.product_checks for each row execute function public.guard_product_check();

create or replace function public.product_checks_quota_ok() returns boolean
language sql stable security definer set search_path = public as $$
  select (select count(*) from product_checks where user_id = auth.uid() and created_at > now() - interval '24 hours') < 20
$$;

create or replace function public.manages_checks(mid text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.owns_merchant(mid) or public.staff_role(mid) is not null
$$;

alter table public.product_checks enable row level security;
drop policy if exists "retours visibles" on public.product_checks;
drop policy if exists "retour créé" on public.product_checks;
drop policy if exists "retour modifié" on public.product_checks;
drop policy if exists "retour supprimé" on public.product_checks;
create policy "retours visibles" on public.product_checks for select
  using (user_id = auth.uid() or public.manages_checks(merchant_id) or public.is_admin());
create policy "retour créé" on public.product_checks for insert with check (
  (auth.uid() is not null and not public.is_blocked() and public.product_checks_quota_ok()) or public.is_admin());
create policy "retour modifié" on public.product_checks for update
  using (((user_id = auth.uid() or public.manages_checks(merchant_id)) and not public.is_blocked()) or public.is_admin())
  with check (((user_id = auth.uid() or public.manages_checks(merchant_id)) and not public.is_blocked()) or public.is_admin());
create policy "retour supprimé" on public.product_checks for delete using (user_id = auth.uid() or public.is_admin());

revoke all on public.product_checks from anon;
grant select, insert, update, delete on public.product_checks to authenticated;

-- ---------- Résumé anonyme affiché sur la fiche produit (visiteurs compris) ----------
create or replace function public.product_check_summary(pid text) returns jsonb
language sql stable security definer set search_path = public as $$
  with p as (
    select id, coalesce(nullif(data->>'updatedAt', '')::timestamptz, updated_at) as upd from products
    where id = pid and state = 'published'
  ), c as (
    select k.* from product_checks k, p
    where k.product_id = p.id and k.created_at > greatest(p.upd, now() - interval '3 days')
  )
  select jsonb_build_object(
    'in', (select count(*) from c where kind = 'in'),
    'out', (select count(*) from c where kind = 'out'),
    'price', (select count(*) from c where kind = 'price'),
    'last_in', (select max(created_at) from c where kind = 'in'),
    'last_out', (select max(created_at) from c where kind = 'out'),
    'last_price', (select max(created_at) from c where kind = 'price')
  )
$$;
revoke all on function public.product_check_summary(text) from public;
grant execute on function public.product_check_summary(text) to anon, authenticated;

-- Correctif du 29/11 : retours envoyés depuis un compte admin, restés sans commerce
update public.product_checks k set merchant_id = p.merchant_id from public.products p
where p.id = k.product_id and coalesce(k.merchant_id, '') = '';
