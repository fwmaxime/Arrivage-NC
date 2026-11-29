-- =====================================================================
-- ARRIVAGE : correctif « Toujours dispo ? » — 29/11/2026
-- Un retour envoyé depuis un compte admin n'était pas rattaché au commerce (le commerçant ne le voyait pas).
-- À coller dans Supabase > SQL Editor > New query, puis « Run ». Ne supprime rien. Déjà inclus dans retours-magasin.sql.
-- =====================================================================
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
    new.created_at := now(); new.status := 'open'; new.handled_at := null;
    if new.kind <> 'price' then new.seen_price := null; end if;
  else
    new.kind := old.kind; new.seen_price := old.seen_price; new.created_at := old.created_at;
    new.handled_at := case when new.status = 'done' then now() else null end;
  end if;
  return new;
end $$;

-- Rattache au bon commerce les retours déjà envoyés sans commerce
update public.product_checks k set merchant_id = p.merchant_id from public.products p
where p.id = k.product_id and coalesce(k.merchant_id, '') = '';
