-- =====================================================================
-- ARRIVAGE : forfait Enseigne et stock en temps réel — 30/11/2026
-- À coller dans Supabase > SQL Editor > New query, puis « Run ». Peut être relancé sans risque.
-- À relancer après chaque exécution de schema.sql ou staff.sql (qui remettent les anciennes règles).
--
-- Fonctionnement :
--   1. l'admin passe le commerce au forfait « enseigne » ;
--   2. le propriétaire crée une clé secrète dans Pro > Stock en direct (stock_key_new) ;
--   3. le logiciel de stock de l'enseigne appelle stock_push(clé, liste) à chaque vente ou réassort :
--      POST https://<projet>.supabase.co/rest/v1/rpc/stock_push
--      en-têtes : apikey = clé publique du site, Content-Type: application/json
--      corps    : {"api_key":"arv_…","items":[{"code":"3700123456789","store":"Dumbéa","qty":12,"price":4990}]}
--   4. seuls les produits publiés par l'enseigne avec ce code article sont mis à jour ;
--      le site des visiteurs se met à jour tout seul (Realtime, déjà actif sur products).
-- =====================================================================

-- ---------- Le forfait Enseigne a les mêmes droits que Premium (et plus) ----------
create or replace function public.top_plan(p text) returns boolean
language sql immutable as $$ select coalesce(p, '') in ('premium', 'enseigne') $$;

create or replace function public.staff_role(mid text) returns text
language sql stable security definer set search_path = public as $$
  select s.data->>'role' from staff s
  where s.merchant_id = mid and s.data->>'userId' = auth.uid()::text and s.data->>'status' = 'active'
    and not public.is_blocked()
    and exists (select 1 from merchants m where m.id = mid and public.top_plan(m.data->>'plan'))
  limit 1
$$;

create or replace function public.guard_product() returns trigger
language plpgsql security definer set search_path = public as $$
declare plan text;
begin
  if current_setting('arrivage.bump', true) = '1' then return new; end if;
  if tg_op = 'INSERT' then
    new.data := new.data || '{"views":0,"favBase":0,"contacts":0,"alertHits":0}'::jsonb;
  else
    new.data := new.data || jsonb_build_object(
      'views', coalesce(old.data->'views', '0'), 'favBase', coalesce(old.data->'favBase', '0'),
      'contacts', coalesce(old.data->'contacts', '0'), 'alertHits', coalesce(old.data->'alertHits', '0'));
    -- Stock en direct : seul le logiciel de l'enseigne (stock_push) change le stock d'un produit synchronisé,
    -- pour qu'une page restée ouverte ne remette pas un ancien chiffre.
    if current_setting('arrivage.sync', true) is distinct from '1' and old.data ? 'syncedAt'
       and coalesce(new.data->>'sku', '') = coalesce(old.data->>'sku', '') then
      new.data := (new.data - 'stockByStore' - 'syncedAt' - 'qty') || jsonb_strip_nulls(jsonb_build_object(
        'stockByStore', old.data->'stockByStore', 'syncedAt', old.data->'syncedAt', 'qty', old.data->'qty'));
    end if;
  end if;
  if public.is_admin() then return new; end if;
  if tg_op = 'UPDATE' and not public.owns_merchant(old.data->>'merchantId') and public.staff_role(old.data->>'merchantId') = 'seller' then
    new.data := old.data || jsonb_strip_nulls(jsonb_build_object(
      'status', new.data->'status', 'qty', new.data->'qty', 'updatedAt', new.data->'updatedAt', 'arrivedAt', new.data->'arrivedAt'));
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.data := new.data || '{"featured":false}'::jsonb;
    if new.data->>'state' = 'hidden' then new.data := new.data || '{"state":"draft"}'::jsonb; end if;
  else
    new.data := new.data || jsonb_build_object('featured', coalesce(old.data->'featured', 'false'), 'merchantId', old.data->'merchantId');
    if old.data->>'state' = 'hidden' then new.data := new.data || '{"state":"hidden"}'::jsonb;
    elsif new.data->>'state' = 'hidden' then new.data := new.data || jsonb_build_object('state', old.data->'state');
    end if;
  end if;
  select m.data->>'plan' into plan from merchants m where m.id = new.data->>'merchantId';
  if not public.top_plan(plan) then new.data := new.data || '{"sponsored":false}'::jsonb; end if;
  return new;
end $$;

-- Équipe : 10 membres en Premium, 25 en Enseigne
create or replace function public.guard_staff() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int;
begin
  if public.is_admin() or current_setting('arrivage.sys', true) = '1' then return new; end if;
  if tg_op = 'INSERT' and not exists (select 1 from staff where id = new.id) then
    select case when data->>'plan' = 'enseigne' then 25 else 10 end into lim from merchants where id = new.data->>'merchantId';
    lim := coalesce(lim, 10);
    if (select count(*) from staff where merchant_id = new.data->>'merchantId') >= lim then
      raise exception 'Limite de % membres atteinte', lim;
    end if;
    new.data := (new.data - 'userId' - 'joinedAt') || jsonb_build_object('status', 'invited',
      'code', coalesce(nullif(new.data->>'code', ''), upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8))));
  elsif tg_op = 'UPDATE' then
    new.data := (new.data - 'userId' - 'joinedAt' - 'status' - 'code') || jsonb_strip_nulls(jsonb_build_object(
      'userId', old.data->'userId', 'joinedAt', old.data->'joinedAt', 'status', old.data->'status', 'code', old.data->'code',
      'merchantId', old.data->'merchantId'));
  end if;
  return new;
end $$;

create or replace function public.join_staff(invite text) returns text
language plpgsql security definer set search_path = public as $$
declare r record; c text := upper(regexp_replace(coalesce(invite, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if public.is_blocked() then raise exception 'Compte bloqué'; end if;
  if length(c) < 8 then raise exception 'Code invalide'; end if;
  select * into r from staff
    where upper(regexp_replace(coalesce(data->>'code', ''), '[^A-Za-z0-9]', '', 'g')) = c and data->>'status' = 'invited' limit 1;
  if not found then raise exception 'Code invalide'; end if;
  if exists (select 1 from merchants where id = r.merchant_id and owner = auth.uid()) then raise exception 'Vous êtes le propriétaire de ce commerce'; end if;
  if exists (select 1 from staff where merchant_id = r.merchant_id and data->>'userId' = auth.uid()::text) then raise exception 'Vous faites déjà partie de cette équipe'; end if;
  if not exists (select 1 from merchants where id = r.merchant_id and public.top_plan(data->>'plan')) then raise exception 'Forfait Premium ou Enseigne requis'; end if;
  perform set_config('arrivage.sys', '1', true);
  update staff set data = (data - 'code') || jsonb_build_object('userId', auth.uid()::text, 'status', 'active', 'joinedAt', public.now_iso())
    where id = r.id;
  perform set_config('arrivage.sys', '0', true);
  return r.merchant_id;
end $$;
revoke all on function public.join_staff(text) from public;
grant execute on function public.join_staff(text) to authenticated;

-- « Je cherche ce produit » : l'Enseigne voit tout, comme Premium (seule la ligne du forfait change)
do $$
declare d text;
begin
  select pg_get_functiondef('public.wanted_stats(text)'::regprocedure) into d;
  if position('when ''enseigne''' in d) = 0 then
    d := replace(d, 'when ''premium'' then ''premium'' when ''business''', 'when ''premium'' then ''premium'' when ''enseigne'' then ''premium'' when ''business''');
    execute d;
  end if;
exception when undefined_function then null;
end $$;

-- ---------- Clés secrètes et journal ----------
create table if not exists public.stock_keys (
  merchant_id text primary key references public.merchants(id) on delete cascade,
  key_hash text not null unique,
  key_hint text not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
alter table public.stock_keys enable row level security; -- aucune règle : lu uniquement par les fonctions ci-dessous

create table if not exists public.stock_sync_log (
  id bigserial primary key,
  merchant_id text not null references public.merchants(id) on delete cascade,
  at timestamptz not null default now(),
  source text not null default 'api',
  received int not null default 0,
  updated int not null default 0,
  unknown int not null default 0,
  unknown_codes jsonb not null default '[]'::jsonb
);
create index if not exists stock_sync_log_m on public.stock_sync_log (merchant_id, at desc);
alter table public.stock_sync_log enable row level security;
drop policy if exists "journal stock" on public.stock_sync_log;
create policy "journal stock" on public.stock_sync_log for select using (public.owns_merchant(merchant_id) or public.is_admin());

create or replace function public.stock_hash(k text) returns text
language sql immutable as $$ select encode(sha256(convert_to(coalesce(k, ''), 'UTF8')), 'hex') $$;

-- Crée (ou remplace) la clé du commerce. Renvoie la clé en clair UNE seule fois.
create or replace function public.stock_key_new(mid text) returns text
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if not (public.is_owner(mid) or public.is_admin()) then raise exception 'Réservé au propriétaire du commerce'; end if;
  if not exists (select 1 from merchants where id = mid and data->>'plan' = 'enseigne') then raise exception 'Forfait Enseigne requis'; end if;
  k := 'arv_' || encode(extensions.gen_random_bytes(24), 'hex');
  insert into stock_keys (merchant_id, key_hash, key_hint) values (mid, public.stock_hash(k), right(k, 4))
    on conflict (merchant_id) do update set key_hash = excluded.key_hash, key_hint = excluded.key_hint, created_at = now(), last_used_at = null;
  return k;
end $$;

create or replace function public.stock_key_revoke(mid text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_owner(mid) or public.is_admin()) then raise exception 'Réservé au propriétaire du commerce'; end if;
  delete from stock_keys where merchant_id = mid;
end $$;

create or replace function public.stock_key_info(mid text) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.owns_merchant(mid) or public.is_admin() then
    coalesce((select jsonb_build_object('active', true, 'hint', key_hint, 'createdAt', created_at, 'lastUsedAt', last_used_at)
      from stock_keys where merchant_id = mid), '{"active":false}'::jsonb)
  else '{"active":false}'::jsonb end
$$;

-- ---------- Mise à jour du stock (interne) ----------
-- items : [{"code": "...", "store": "Dumbéa" (facultatif), "qty": 12 (facultatif), "price": 4990 (facultatif)}]
create or replace function public.stock_apply(mid text, items jsonb, src text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  it jsonb; c text; st text; q int; pr numeric; n int; upd int := 0; unk int := 0; codes jsonb := '[]'::jsonb; total int := 0;
begin
  if jsonb_typeof(items) is distinct from 'array' then raise exception 'items doit être une liste'; end if;
  total := jsonb_array_length(items);
  if total > 2000 then raise exception 'Maximum 2000 lignes par envoi'; end if;
  perform set_config('arrivage.sync', '1', true);
  for it in select value from jsonb_array_elements(items) loop
    c := left(trim(coalesce(it->>'code', it->>'sku', '')), 64);
    st := nullif(left(trim(coalesce(it->>'store', '')), 80), '');
    q := case when jsonb_typeof(it->'qty') = 'number' then greatest(0, least(1000000, (it->>'qty')::numeric::int)) end;
    pr := case when jsonb_typeof(it->'price') = 'number' and (it->>'price')::numeric > 0 then least(100000000, (it->>'price')::numeric) end;
    if c = '' then unk := unk + 1; continue; end if;
    update products p set
      data = (p.data - 'stockByStore') || jsonb_strip_nulls(jsonb_build_object(
        'stockByStore', x.sbs,
        'qty', coalesce(x.tot, p.data->'qty'),
        'status', case
          when x.tot is null then p.data->'status'
          when (x.tot)::int <= 0 then '"out"'::jsonb
          when (x.tot)::int <= 5 then '"limited"'::jsonb
          when p.data->>'status' in ('out', 'limited', 'soon') then '"restock"'::jsonb
          else p.data->'status' end,
        'price', coalesce(to_jsonb(round(pr)), p.data->'price'),
        'updatedAt', to_jsonb(public.now_iso()),
        'syncedAt', to_jsonb(public.now_iso()))),
      updated_at = now()
    from (
      select p2.id,
        case when st is not null and q is not null then coalesce(p2.data->'stockByStore', '{}'::jsonb) || jsonb_build_object(st, q)
             when st is null and q is not null then null
             else p2.data->'stockByStore' end as sbs
      from products p2 where p2.merchant_id = mid and p2.data->>'sku' = c
    ) y
    cross join lateral (
      select case when q is null then null
                  when y.sbs is null then to_jsonb(q)
                  else to_jsonb((select coalesce(sum(greatest(0, (v)::text::numeric))::int, 0) from jsonb_each(y.sbs) e(k, v) where jsonb_typeof(v) = 'number')) end as tot,
             y.sbs
    ) x
    where p.id = y.id;
    get diagnostics n = row_count;
    if n = 0 then
      unk := unk + 1;
      if jsonb_array_length(codes) < 20 then codes := codes || to_jsonb(c); end if;
    else upd := upd + n; end if;
  end loop;
  perform set_config('arrivage.sync', '0', true);
  insert into stock_sync_log (merchant_id, source, received, updated, unknown, unknown_codes) values (mid, src, total, upd, unk, codes);
  delete from stock_sync_log where merchant_id = mid and id not in (select id from stock_sync_log where merchant_id = mid order by at desc limit 200);
  return jsonb_build_object('ok', true, 'received', total, 'updated', upd, 'unknown', unk, 'unknownCodes', codes);
end $$;
revoke all on function public.stock_apply(text, jsonb, text) from public, anon, authenticated;

-- Appelé par le logiciel de stock de l'enseigne (sans compte, avec la clé secrète)
create or replace function public.stock_push(api_key text, items jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare mid text;
begin
  select merchant_id into mid from stock_keys where key_hash = public.stock_hash(api_key);
  if mid is null then raise exception 'Clé invalide' using errcode = '28000'; end if;
  if not exists (select 1 from merchants where id = mid and data->>'plan' = 'enseigne' and status = 'active') then
    raise exception 'Forfait Enseigne inactif' using errcode = '28000';
  end if;
  update stock_keys set last_used_at = now() where merchant_id = mid;
  return public.stock_apply(mid, items, 'api');
end $$;
revoke all on function public.stock_push(text, jsonb) from public;
grant execute on function public.stock_push(text, jsonb) to anon, authenticated;

-- Essai depuis Pro > Stock en direct (propriétaire, gérant ou admin connecté)
create or replace function public.stock_push_test(mid text, items jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not (public.owns_merchant(mid) or public.is_admin()) then raise exception 'Réservé au commerce'; end if;
  if not exists (select 1 from merchants where id = mid and data->>'plan' = 'enseigne') then raise exception 'Forfait Enseigne requis'; end if;
  if jsonb_typeof(items) = 'array' and jsonb_array_length(items) > 50 then raise exception 'Maximum 50 lignes pour un essai'; end if;
  return public.stock_apply(mid, items, 'essai');
end $$;
revoke all on function public.stock_push_test(text, jsonb) from public, anon;
grant execute on function public.stock_push_test(text, jsonb) to authenticated;

revoke all on function public.stock_key_new(text) from public, anon;
revoke all on function public.stock_key_revoke(text) from public, anon;
revoke all on function public.stock_key_info(text) from public, anon;
grant execute on function public.stock_key_new(text) to authenticated;
grant execute on function public.stock_key_revoke(text) to authenticated;
grant execute on function public.stock_key_info(text) to authenticated;
