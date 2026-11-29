-- =====================================================================
-- ARRIVAGE : remise à zéro du site avant l'ouverture officielle (29/11/2026)
-- À coller dans Supabase > SQL Editor > New query, puis « Run ». Peut être relancé sans risque.
-- À relancer après chaque exécution de schema.sql.
--
-- Ce script N'EFFACE RIEN : il crée seulement la fonction admin_reset_site, appelée par le bouton
-- « Remettre le site à zéro » (Admin > Vue d'ensemble), réservé aux administrateurs.
--
-- Le bouton efface : commerces, annonces, avis, signalements, anciennes réservations, équipes,
--   recherches (mots tapés et « Je cherche ce produit »), retours « Toujours dispo ? »,
--   statistiques et historique d'activité. Les favoris, commerces suivis et notifications
--   des comptes sont vidés (ils pointaient vers des annonces effacées).
-- Le bouton garde : tous les comptes (les commerçants redeviennent clients), les comptes admin,
--   les alertes des clients, les réglages et les catégories.
-- Les photos déjà envoyées restent dans le stockage (sans effet sur le site).
-- =====================================================================

create or replace function public.admin_reset_site(confirmation text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n_m int; n_p int;
begin
  if not public.is_admin() then raise exception 'Réservé aux administrateurs'; end if;
  if confirmation is distinct from 'REMETTRE A ZERO' then raise exception 'Confirmation incorrecte'; end if;
  select count(*) into n_m from merchants;
  select count(*) into n_p from products;
  if to_regclass('public.product_checks') is not null then execute 'delete from public.product_checks'; end if;
  if to_regclass('public.wanted') is not null then execute 'delete from public.wanted'; end if;
  delete from reports;
  delete from reviews;
  delete from reservations;
  delete from staff;
  delete from products;
  delete from daily_stats;
  delete from searches;
  delete from merchants;
  delete from activity;
  update user_state set data = data || '{"favorites":[],"follows":[],"notifications":[],"searchLog":{},"currentMerchant":"","actAs":null}'::jsonb;
  perform set_config('arrivage.sys', '1', true);
  update profiles set role = 'client' where role = 'merchant';
  perform set_config('arrivage.sys', '0', true);
  return jsonb_build_object('merchants', n_m, 'products', n_p);
end $$;
revoke all on function public.admin_reset_site(text) from public;
grant execute on function public.admin_reset_site(text) to authenticated;
