# ARRIVAGE NC

Site : https://arrivagenc.com (GitHub Pages, branche `main`, racine).

**Le site est ouvert au public depuis le 27/11/2026** : `index.html` est l'application (indexable). L'ancienne page « ARRIVAGE revient bientôt » est gardée dans `maintenance.html`.

**Stand-by** : un administrateur peut mettre le site en pause depuis l'espace Admin (Vue d'ensemble > « Mettre en stand-by »). Les visiteurs voient « Bientôt de retour », les admins voient toujours le site, et le site de test `demo-x7q4/` n'est pas concerné.

Remettre en maintenance à la main (secours) : `cp maintenance.html index.html && git commit -am "Maintenance" && git push`.
Mettre à jour le site officiel après un build : `bash sources/build.sh "$PWD/demo-x7q4/index.html" && grep -v 'name="robots"' demo-x7q4/index.html > index.html && cp demo-x7q4/version.json version.json`.

**Appli installable et nouvelle identité sur le site officiel depuis le 28/11/2026** (PR 15).

- `demo-x7q4/index.html` : le prototype interactif complet (données fictives, paiement simulé), mis de côté et non référencé (noindex).
- `sources/` : le code source du prototype (React + TypeScript, assemblé avec esbuild via `build.sh`).
- `CNAME` : domaine personnalisé, à ne pas supprimer.

## Version « Premium » (test, 02/12/2026)

`https://arrivagenc.com/demo-x7q4/premium/` (ajouter `?demo=1` pour les exemples) : la même application avec un design plus haut de gamme. Titres en serif éditoriale (Fraunces), plus d'air entre les sections, cartes sans bordure avec ombres douces, bloc de recherche avec lumière, houle et grain, boutons orange en relief, barre du bas en verre dépoli et animations d'entrée douces. Clair et sombre.

- Le design tient dans un seul fichier, `sources/src/premium.css`, ajouté après `styles.css`. Aucun changement de code React ni de Supabase.
- Régénérer après chaque build du site de test : `bash sources/premium.sh` (lit `demo-x7q4/index.html` et écrit `demo-x7q4/premium/`, sans `npm install`).
- Pour l'adopter sur le site officiel : ajouter `premium.css` à la suite de `styles.css` dans `build.sh` (et la police Fraunces dans le lien Google Fonts), puis la commande habituelle de mise à jour.

## Remettre le prototype en ligne

```sh
git mv -f demo-x7q4/index.html index.html && git commit -m "Remise en ligne du prototype" && git push
```
(puis retirer la ligne `<meta name="robots" content="noindex, nofollow">` en tête du fichier si on veut qu'il soit indexé)

## Sauvegardes

- **Version finale avant la refonte de l'accueil** (27/11/2026) : commit `c3f67ef` de `main`, servie telle quelle sur `demo-x7q4/v1/` (https://arrivagenc.com/demo-x7q4/v1/).
  Pour la restaurer sur l'URL démo : `cp demo-x7q4/v1/index.html demo-x7q4/index.html && git checkout c3f67ef -- sources && git commit -am "Retour à la version finale" && git push`.

## Mode démonstration

`https://arrivagenc.com/demo-x7q4/?demo=1` (ou le lien « Voir un aperçu avec des exemples ») affiche des commerces et produits d'exemple fictifs, gardés uniquement dans le navigateur : rien n'est envoyé à Supabase. Le bouton « Quitter » du bandeau revient aux vraies données.

## Restaurants, promotions flash et mises en avant

- Catégorie **Restaurants** (`restauration`) : un restaurant publie des offres datées (plat du jour, suggestion du week-end, menu, offre limitée, promo).
- Tout commerce peut créer une **promotion flash** (Black Friday, week-end…) : case « Promotion flash ou offre limitée » du formulaire de publication, ou bouton « Mettre en promo » dans Mes publications. Prix barré ou remise libre, dates de début et de fin.
- Côté client : annoncée « Bientôt » jusqu'à 14 jours avant, visible pendant la période, puis masquée automatiquement. Recherche « promo », filtre « Promos et offres », sections d'accueil « Promos et offres du moment » et « Côté restaurants ».
- Les publications **sponsorisées** (forfait Premium) et « À la une » (admin) apparaissent dans le bandeau « À la une » juste sous la barre de recherche de l'accueil, et jusqu'à 2 en tête des résultats de recherche.
- Aucune modification de la base Supabase : l'offre est enregistrée dans la publication (champ `deal`).
- **Adresses des pages** : chaque écran a son adresse (`#/produit/<id>`, `#/commerce/<id>`, `#/recherche?q=…`, `#/pro/publications`, `#/admin/signalements`…), gérée dans `sources/src/url.ts`. Le bouton retour du navigateur et du téléphone revient à la page précédente, et « Partager » envoie le lien du produit.
- **Blocage d'un compte** (Admin > Utilisateurs > Bloquer) : la personne est déconnectée dans les 20 secondes et ne voit plus que la page « Accès suspendu », sur ce navigateur même déconnectée ou avec un autre compte (`sources/src/blocked.tsx`). Côté serveur, lancer une fois `supabase/blocage.sql` dans le SQL Editor (à relancer après chaque exécution de `schema.sql`) : le compte est banni de Supabase Auth et ses sessions fermées.
- **Réservation retirée** (27/11/2026) : le bouton « Réserver » n'existe plus (abus et produits jamais retirés). L'achat en ligne le remplacera ; les anciennes réservations restent consultables.
- **Achat en ligne, payé directement au commerçant** : le commerçant colle un lien de paiement (banque, Stripe, PayPal, sa boutique en ligne) dans Ma fiche, ou un lien différent par produit dans le formulaire de publication. Un bouton « Acheter » apparaît alors sur ses produits. ARRIVAGE ne touche pas l'argent et ne prend pas de commission : le modèle économique reste les abonnements. Liens `https://` uniquement.
- **Navigation sur téléphone et iPad** (28/11/2026, `sources/src/navkit.tsx`) : dans les espaces Pro et Admin, la barre du bas garde 4 pages principales et un onglet « Plus » ouvre les autres, rangées par thème, avec pastilles. Pro : carte « À faire » sur le tableau de bord, recherche dans Mes publications, filtres « Épuisées » et « À vérifier » (3 semaines sans mise à jour), stock en un geste (En stock / Stock limité / Épuisé). Admin : recherche globale en haut (commerces, comptes, publications ; Ctrl+K sur ordinateur), fil d'Ariane et liens directs sur la fiche d'un commerçant (ses publications, signalements, avis, voir sa fiche comme un client).
- **Navigation clients** (28/11/2026, en ligne sur le site officiel) : barre du bas Accueil · Explorer · Rechercher (gros bouton central) · Commerces · Moi ; page « Moi » (`#/moi`, `MePage` dans `navkit.tsx`) qui regroupe alertes, favoris, commerces suivis et compte ; « Vus récemment » sur l'accueil (gardé sur l'appareil, `recentViews` dans `finder.ts`) ; rayons sur la fiche d'un commerce (`#/commerce/<id>?rayon=…`).
- **« Toujours dispo ? »** (29/11/2026, `sources/src/checks.tsx`, site officiel et site de test ; encadré caché tant que le script serveur n'est pas lancé) : sur la fiche produit, un client connecté passé en magasin indique « il en reste », « il n'y en a plus » ou « le prix est faux » (prix vu en option). Un retour par client, par produit et par jour, 20 par jour au maximum. Le commerçant le voit dans « À faire » et dans l'onglet « Retours clients » de Mes publications (correction du prix en un geste) ; les admins dans Admin > Retours magasin. Les choix « Prix incorrect » et « Produit épuisé » ont été retirés du bouton « Signaler » (modération) pour éviter le doublon. Serveur : `supabase/retours-magasin.sql`.
- **« De retour en stock »** (30/11/2026) : le mot « Réassort » est remplacé partout par « De retour » (« De retour aujourd'hui », « De retour il y a 2 jours ») ; le statut s'appelle « De retour en stock » (id `restock` inchangé, aucun changement Supabase).
- **Stock sans chiffre côté clients** (30/11/2026) : la fiche produit n'affiche plus la quantité saisie par le commerçant (« 12 unités en stock » devenait faux à chaque vente). Les clients voient « En stock », « Plus que quelques-uns » (stock limité ; « Dernières parts » pour les restaurants) ou « Épuisé », avec la date de mise à jour. Le commerçant change l'état en un geste dans Mes publications ; la quantité reste facultative et visible par lui seul.
- **« Arrive dans N jours »** (29/11/2026, `isUpcoming` / `arrivesIn` dans `sources/src/data.ts`) : un arrivage publié avec une date à venir (quel que soit le statut choisi) affiche « Arrive demain » ou « Arrive dans N jours » sur les cartes, la fiche produit, « À la une », « Bientôt en magasin » et dans Pro > Publications ; il compte comme « Bientôt disponible » (filtres, hors « En stock ») jusqu'au jour J, puis reprend son statut. Jours comptés à l'heure de Nouméa. Aucun changement Supabase.
- **Comment ça marche** (`sources/src/how.tsx`) : bandeau refermable sur l'accueil (3 étapes, créer un compte, je suis commerçant) et page `#/comment-ca-marche` avec onglets client / commerçant et questions fréquentes. Lien aussi en pied de page.

## Revue complète du 30/11/2026 (fluidité et incohérences)

- **Ouverture instantanée** : le catalogue public de la dernière visite (commerces actifs, produits en ligne, avis publiés, réglages) est gardé sur l'appareil (`arrivage-catalogue-v1`, `loadCache`/`saveCache` dans `store.tsx`). Dès la 2e visite, l'accueil s'affiche tout de suite puis se met à jour quand le serveur répond ; sans connexion, on voit le dernier catalogue au lieu d'une page vide. Pro et Admin attendent toujours de savoir qui est connecté ; si le site était en stand-by ou l'appareil bloqué, l'écran de chargement reste affiché comme avant.
- **Mises à jour du site** : la page consulte `version.json` (quelques octets, écrit par `build.sh`) au lieu de retélécharger toute la page toutes les 2 minutes. Penser à copier `demo-x7q4/version.json` à la racine (commande ci-dessus).
- **Polices** : seules Inter et Inter Tight sont chargées, sans bloquer l'affichage ; les polices des thèmes Moderne, Éditorial et Doux se chargent quand on les choisit.
- Bouton « Filtres » visible aussi sur iPad et tablette (il manquait entre 641 et 900 px de large), titre « Filtres » plus en double dans la fenêtre.
- « Plus que quelques-uns » partout côté client (pastilles et filtres), comme sur la fiche produit ; les boutons rapides du commerçant gardent « Stock limité ».
- Espace Pro sur téléphone : le 4e onglet est « Recherchés » si le forfait n'inclut pas « Demande » (plus de page verrouillée dans la barre du bas).
- Chronomètre retiré du formulaire « Publier un arrivage » (il faisait aussi ralentir la saisie sur téléphone en redessinant la page chaque seconde).
- Plus de « (s) » : `pl(n, "singulier", "pluriel")` dans `data.ts`.
- Notifications vides : bouton « Créer une alerte », sans onglets inutiles. Pastilles des cartes coupées proprement avant le cœur. Liens « Toutes les promos »… sur une ligne. Profil : commune en liste déroulante, « Inscrire mon commerce » retiré (déjà en pied de page).

## Forfait Enseigne et stock en direct (30/11/2026, MIS DE CÔTÉ)

Masqué sur les deux sites depuis le 30/11/2026 (décision de Maxime, idée notée dans Admin > Idées). Tout le code reste en place : passer `ENSEIGNE_ON` à `true` dans `sources/src/data.ts` pour le réactiver (offre sous les forfaits, page « Stock en direct », pastille LIVE, démo « Hyper Lagon »). Le serveur `supabase/enseigne.sql` est déjà installé.


- Forfait **Enseigne** (`enseigne` dans `PLANS`, `sources/src/data.ts`) : 79 900 F / mois jusqu'à 3 magasins, puis 19 900 F par magasin. Sur devis : il n'est pas dans la grille, mais affiché sous les forfaits (« Demander un rendez-vous ») et attribué par l'admin (sélecteur de forfait habituel). Mêmes droits que Premium, plus 25 employés et le stock en direct.
- **Stock en direct** (`sources/src/live.tsx`, page Pro `#/pro/stock-en-direct`) : le propriétaire crée une clé secrète ; le logiciel de stock de l'enseigne appelle `POST <Supabase>/rest/v1/rpc/stock_push` avec `{"api_key": "...", "items": [{"code", "store", "qty", "price"}]}`. Seuls les produits publiés avec ce **code article** (`Product.sku`, champ du formulaire et colonne « Code article » de l'import) sont mis à jour, magasin par magasin (`Product.stockByStore`). Les visiteurs voient le changement sans recharger (Realtime). Bouton « Essayer maintenant » pour simuler un envoi (aussi en mode démonstration, avec la grande surface fictive « Hyper Lagon »).
- Fiche produit : encadré « Stock en direct » (En stock / Plus que N / Épuisé par magasin) ; pastille « En direct » sur les cartes ; « Toujours dispo ? » masqué pour ces produits.
- Serveur : lancer une fois `supabase/enseigne.sql` (à relancer après `schema.sql` ou `staff.sql`).

## Application installable (écran d'accueil du téléphone)

En attendant l'appli officielle, le site s'installe comme une appli (PWA) :
- iPhone / iPad : Safari > Partager > « Sur l'écran d'accueil ». Android : Chrome > menu ⋮ > « Installer l'application » (ou le bouton « Installer » du site).
- `manifest.webmanifest` (racine) et `demo-x7q4/manifest.webmanifest` (nommé « ARRIVAGE (test) ») : nom, couleurs, icônes, raccourcis.
- `icons/` : icônes et écrans de lancement iPhone, générés par `node sources/pwa/make-icons.js` (à relancer seulement si le logo change).
- `sw.js` (copié par `build.sh` à côté de la page) : ne met rien en cache, affiche seulement une page « Pas de connexion » hors ligne. Après une mise à jour du site officiel, copier aussi `demo-x7q4/sw.js` vers `sw.js` s'il a changé.
- `sources/src/install.tsx` : petite carte « ARRIVAGE en appli » (mobile, après 30 s ou dès la 2e visite, masquée 30 jours si on la ferme), lien « Installer l'appli sur mon téléphone » en pied de page, fenêtre d'aide iPhone / Android, question dans la FAQ.

## Scripts Supabase (SQL Editor > New query > coller > Run)

Ordre à respecter. Chaque script peut être relancé sans risque. **Après toute exécution de `schema.sql`, relancer les suivants.**

1. `supabase/schema.sql` : tables, règles d'accès de base.
2. `supabase/blocage.sql` : blocage complet d'un compte.
3. `supabase/avis.sql` : avis sans réservation (modifiables, un par commerce).
4. `supabase/staff.sql` : comptes employés (Gérant, Vendeur), fonction `join_staff`.
5. `supabase/photos.sql` : bucket de stockage « photos ».
6. `supabase/compte.sql` : bouton « Supprimer mon compte » (fonction `delete_my_account`).
7. `supabase/admin.sql` : suppression d’un commerce ou d’un compte par un admin.
8. `supabase/introuvables.sql` : « Je cherche ce produit » (table `wanted`, fonction `wanted_stats`).
9. `supabase/direct.sql` : mises à jour en direct (déjà appliqué).
10. `supabase/retours-magasin.sql` : « Toujours dispo ? » (table `product_checks`, fonction `product_check_summary`).
11. `supabase/remise-a-zero.sql` : bouton « Remettre le site à zéro » (Admin > Vue d'ensemble, en bas). Le script n'efface rien lui-même. Le bouton efface commerces, annonces, avis, signalements, réservations, équipes, recherches, retours magasin, statistiques et historique ; il garde les comptes (commerçants redevenus clients), les alertes, les réglages et les catégories. Confirmation : taper REMETTRE A ZERO. Le site officiel et le site de test partagent les mêmes données.

**Pages légales** : `sources/src/legal.tsx` (mentions légales, confidentialité, conditions). Compléter l’objet `EDITOR` en haut du fichier (responsables, statut, adresse, directeur de la publication) avant de publier sur le site officiel.

- **Photos** : enregistrées dans le stockage Supabase (bucket `photos/<id du commerce>/…`). Les anciennes photos enregistrées en texte sont déplacées automatiquement la première fois que le commerçant, un gérant ou un admin ouvre le site.
- **Mises à jour en direct** (28/11/2026, en ligne sur le site officiel) : tous les visiteurs, connectés ou non, reçoivent les changements sans rafraîchir.
  - Données (commerces, produits, prix, stocks, avis, stand-by, catégories) : Supabase Realtime prévient la page, qui recharge les lignes modifiées en moins de 2 secondes (`src/store.tsx`, canal « arrivage-live »). Une alerte ou un abonnement qui correspond à un nouveau produit s'affiche aussitôt.
  - Filet de sécurité si le direct ne passe pas : lignes modifiées toutes les 30 s (sinon toutes les 1 à 2 min), au retour sur l'onglet, et catalogue complet toutes les 15 min.
  - Nouvelle version du site : `build.sh` met un numéro de version (`<meta name="build">`). La page le compare à celui du serveur toutes les 2 min et se recharge d'elle-même au prochain changement de page ou au retour sur l'onglet (`src/update.ts`).
- **Outil Excel** : `assets/xlsx-0.18.5.min.js` n'est chargé que sur la page Import (il n'est plus dans la page du site).
- **Comptes employés** : Pro > Équipe (forfait Premium) > Inviter un membre. On envoie le lien et le code à l'employé, qui se connecte avec son propre compte sur `#/rejoindre-equipe`.

## Identité visuelle (28/11/2026)

Couleurs : marine `#0C253F`, crème `#FCF0DC`, orange `#FF7A1F`. Titres en Inter Tight, texte en Inter. Le logo « arrivage. » est vectorisé dans `sources/src/brand.ts` (aucune police à charger) ; les icônes et écrans de lancement de l'appli se régénèrent avec `node sources/pwa/make-icons.js`. Texte orange sur fond clair : utiliser `var(--accent-ink)` (orange foncé lisible), les boutons orange ont un texte marine. L'ancien thème vert reste disponible dans Personnalisation (« Vert d'origine »).


## « Je cherche ce produit » (produits introuvables, 28/11/2026)

- Côté client : bouton « Je cherche ce produit » quand une recherche ne donne rien, encadré « Vous ne trouvez pas… ? Signaler » sous les résultats, et section « Produits que je cherche » dans Mes alertes (marquer trouvé, retirer). Connexion obligatoire ; une alerte est créée en même temps (case cochée par défaut) pour prévenir le client dès qu'un commerce publie le produit.
- Côté commerçant : page Pro > « Produits recherchés » (`#/pro/produits-recherches`) et encart sur le tableau de bord. Demandes regroupées par produit, jamais d'identité. Gratuit et Starter : les 3 plus demandés ; Business : liste complète, communes, dates ; Premium : en plus budgets moyens et précisions des clients. Bouton « Annoncer » = formulaire de publication prérempli.
- Côté admin : Admin > « Produits recherchés » (par produit, ou chaque demande avec son auteur ; suppression d'une demande abusive).
- Limites : une demande par produit et par compte, 30 par 24 h, comptées 90 jours. Le niveau de détail par forfait est fixé côté serveur dans `wanted_stats` (`supabase/introuvables.sql`) et rappelé dans `sources/src/wanted.tsx`.

## Admin > Idées (30/11/2026)

Bloc-notes privé des administrateurs (`sources/src/idees.tsx`, `#/admin/idees`, dans « Plus » > Outils) : titre, détails, statut Plus tard / En cours / Fait. Serveur : `supabase/idees.sql` (table `admin_ideas`, lisible uniquement par les admins).
