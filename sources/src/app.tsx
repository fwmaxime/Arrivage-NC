import React, { useEffect, useRef, useState } from "react";
import { reloadIfStale } from "./update";
import { LegalPage, LegalLinks, type LegalTab } from "./legal";
import { toHash, fromHash } from "./url";
import { useBlockGate, BlockedPage } from "./blocked";
import { HowPage } from "./how";
import { createRoot } from "react-dom/client";
import { Radio, PartyPopper, Lightbulb, Home as HomeI, Compass, BellRing, Heart, Store, Bell, User, MapPin, LayoutDashboard, Package, Plus, Target, Crown, Settings, Calculator, Users, Flag, Layers, ShieldCheck, RotateCcw, Search, X, ChevronDown, Ban, Palette, ShoppingBag, Map as MapIco, Star, FileSpreadsheet, Users as UsersIco, PackageSearch, LayoutGrid, PackageCheck as StoreCheckIco } from "lucide-react";
import { TeamPage, ActAsBanner, NoAccess, JoinTeamPage } from "./team";
import { ImportPage } from "./import";
import { LiveStockPage } from "./live";
import { can as roleCan, ROUTE_PERM, roleById } from "./staff";
const roleName = (r: any) => roleById(r).name;
import { StoreProvider, useStore, myMerchants, myStaffRow, hasSession } from "./store";
import { AuthModal, NeedAccount } from "./auth";
import { NavCtx, Mode, Route } from "./nav";
import { Logo, Toasts, cx, IconBtn, Modal, Btn, MerchantLogo } from "./ui";
import { Explore, ProductPage, AlertsPage, FavoritesPage, MerchantsPage, MerchantPage, ProfilePage, NotificationsPanel, LocationPicker } from "./consumer";
import { Home, SearchBox } from "./home";
import { DemoProvider, DemoBanner, useDemo } from "./demo";
import { MerchantWantedPage, AdminWantedPage } from "./wanted";
import { AdminChecksPage, useMerchantChecks, needsAction, checksFor } from "./checks";
import { MoreSheet, AdminSearch, MePage } from "./navkit";
import { MerchantDashboard, PostsPage, PublishPage, DemandPage, PlansPage, ShopProfile, useMe } from "./merchant";
import { FinanceSimulator } from "./finance-ui";
import { AdminOverview, AdminMerchants, AdminUsers, AdminPosts, AdminCategories } from "./admin";
import { AdminReports, MerchantModeration } from "./moderation";
import { AdminMerchantsPage, MerchantSignup } from "./signup";
import { planById, planRequests } from "./data";
import { AdminMerchantDetail } from "./merchant-detail";
import { MerchantReviews, AdminReviews } from "./reviews";
import { MyReservations, MerchantReservations, AdminReservationsPanel } from "./reservations";
import { ThemeProvider, ThemeSettings, useApplyTheme } from "./theme";
import { InstallBanner, InstallLink } from "./install";
import { useStandby, StandbyPage, StandbySplash, StandbyAdminBar } from "./standby";
import { useFete, useApplyFete, FetePreviewBar, AdminFetesPage } from "./fetes";
import { AdminIdeasPage } from "./idees";

// Nouveau design (redesign.css) : seulement sur le site de test. Le site officiel garde l'ancien tant qu'on ne l'a pas validé.
if (/\/demo-x7q4\//.test(location.pathname)) {
  document.documentElement.classList.add("rd");
  // Aperçu des 3 styles à choisir (styles-apercu.css) : ?style=a, b ou c, gardé sur l'appareil ; ?style=0 revient au design de base
  const STYLE_FONTS: Record<string, string> = {
    a: "family=Bricolage+Grotesque:opsz,wght@12..96,600..800",
    b: "family=Archivo:wdth,wght@62..125,400..900",
    c: "family=Unbounded:wght@500..800&family=Manrope:wght@400..800",
  };
  let st = "";
  try {
    const q = new URLSearchParams(location.search).get("style");
    if (q != null) localStorage.setItem("arrivage-style-apercu", q);
    st = localStorage.getItem("arrivage-style-apercu") || "";
  } catch {}
  if (STYLE_FONTS[st]) {
    document.documentElement.classList.add("st-" + st);
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?" + STYLE_FONTS[st] + "&display=swap";
    document.head.appendChild(l);
  }
}

const UI_KEY = "arrivage-ui-v2";
// Nettoie les données du prototype (anciennes clés)
try { localStorage.removeItem("arrivage-v1-ui"); localStorage.removeItem("arrivage-v1-state"); } catch {}
const DEFAULT_ROUTE: Record<Mode, Route> = { consumer: { name: "home" }, merchant: { name: "dashboard" }, admin: { name: "overview" } };
function loadUI() {
  try { const x = JSON.parse(localStorage.getItem(UI_KEY) || "null"); if (x && x.mode && x.routes) return x; } catch {}
  return { mode: "consumer", routes: { ...DEFAULT_ROUTE } };
}

function SpaceBar({ mode, setMode, go, route }: any) {
  const { s } = useStore();
  const admin = s.me?.role === "admin";
  const merchant = admin || myMerchants(s).length > 0;
  if (!s.me || (!merchant && !admin)) return null;
  const opts = [{ v: "consumer", l: "Site client", s: "Client" }, ...(merchant ? [{ v: "merchant", l: "Mon commerce", s: "Pro" }] : []), ...(admin ? [{ v: "admin", l: "Admin et finances", s: "Admin" }] : [])];
  return (
    <div className="demobar">
      <div className="demobar-in">
        <span className="demobar-l"><span className="live-dot" /> <span className="demobar-name">{s.me.displayName}</span></span>
        <div className="mode-switch" role="tablist" aria-label="Espace">
          {opts.map((o) => (
            <button key={o.v} role="tab" aria-selected={mode === o.v} className={cx(mode === o.v && "is-on")} onClick={() => setMode(o.v)}><span className="hide-xs">{o.l}</span><span className="show-xs">{o.s}</span></button>
          ))}
        </div>
        <span className="demobar-r hide-sm">{admin ? "Compte administrateur" : "Compte commerçant"}</span>
        <button className={cx("demobar-theme", route.name === "theme" && "is-on")} onClick={() => go("theme")} title="Personnaliser le thème de cet espace"><Palette size={14} /><span className="hide-sm">Thème</span></button>
      </div>
    </div>
  );
}

// ---------- Consommateur ----------
function ConsumerShell({ route, go }: any) {
  const { s, openAuth } = useStore();
  const [notif, setNotif] = useState(false);
  const [loc, setLoc] = useState(false);
  const [msearch, setMsearch] = useState(false);
  useEffect(() => { setMsearch(false); setNotif(false); }, [route.name, JSON.stringify(route.params || {})]);
  const unread = s.notifications.filter((n) => !n.read).length;
  const hasRes = s.reservations.some((r) => r.buyerId === s.me?.id); // anciennes réservations seulement : on ne peut plus réserver
  const resActive = s.reservations.filter((r) => r.buyerId === s.me?.id && (r.status === "paid" || r.status === "ready")).length;
  const links = [
    { n: "home", l: "Accueil", i: HomeI }, { n: "explore", l: "Explorer", i: Compass }, { n: "alerts", l: "Alertes", i: BellRing },
    { n: "favorites", l: "Favoris", i: Heart }, { n: "merchants", l: "Commerces", i: Store }, ...(hasRes ? [{ n: "orders", l: "Réservations", i: ShoppingBag, desk: true }] : []),
  ];
  const page = (() => {
    switch (route.name) {
      case "explore": return <Explore params={route.params} />;
      case "product": return <ProductPage params={route.params} />;
      case "alerts": return <AlertsPage params={route.params} />;
      case "favorites": return <FavoritesPage params={route.params} />;
      case "me": return <MePage />;
      case "merchants": return <MerchantsPage params={route.params} />;
      case "merchant": return <MerchantPage params={route.params} />;
      case "profile": return <ProfilePage />;
      case "signup": return <MerchantSignup />;
      case "orders": return s.me ? <MyReservations /> : <NeedAccount title="Mes réservations" body="Connectez-vous pour voir et suivre vos réservations." />;
      case "how": return <HowPage />;
      case "join": return <JoinTeamPage params={route.params} />;
      case "mentions": case "privacy": case "terms": return <LegalPage tab={route.name as LegalTab} />;
      case "theme": return <ThemeSettings />;
      default: return <Home />;
    }
  })();
  const isActive = (n: string) => route.name === n || (n === "explore" && route.name === "product") || (n === "merchants" && route.name === "merchant") || (n === "me" && ME_PAGES.includes(route.name));
  // Barre du bas (téléphone, iPad en portrait) : Rechercher au centre, et « Moi » regroupe alertes, favoris et compte
  const alertUnread = s.notifications.filter((n) => !n.read && n.kind === "alert").length;
  const mobile = [
    { n: "home", l: "Accueil", i: HomeI }, { n: "explore", l: "Explorer", i: Compass },
    { n: "search", l: "Rechercher", i: Search, fab: true },
    { n: "merchants", l: "Commerces", i: Store }, { n: "me", l: "Moi", i: User, badge: alertUnread },
  ];
  return (
    <div className="shell-c">
      <header className="chead">
        <div className="chead-in">
          <button className="logo-btn" onClick={() => go("home")} aria-label="Accueil ARRIVAGE"><Logo size={24} /></button>
          <div className={cx("chead-search hide-md", route.name === "home" && "is-home")}>{route.name !== "home" && route.name !== "explore" && <SearchBox initial="" />}</div>
          <nav className="cnav hide-md">{links.slice(1).map((x) => <button key={x.n} className={cx(isActive(x.n) && "is-on")} onClick={() => go(x.n, {})}>{x.l}</button>)}</nav>
          <div className="chead-r">
            <button className="locbtn" onClick={() => setLoc(true)}><MapPin size={15} /><span>{s.profile.commune || "Toute la Calédonie"}</span><ChevronDown size={14} className="hide-xs" /></button>
            {hasRes && <div className="bell-wrap show-md"><IconBtn icon={ShoppingBag} label="Mes réservations" active={route.name === "orders"} onClick={() => go("orders")} />{resActive > 0 && <span className="badge">{resActive}</span>}</div>}
            <div className="bell-wrap"><IconBtn icon={Bell} label="Notifications" onClick={() => setNotif(true)} />{unread > 0 && <span className="badge">{unread}</span>}</div>
            {s.me || (!s.ready && hasSession()) ? <IconBtn icon={User} label="Mon compte" className="hide-md" active={route.name === "profile"} onClick={() => go("profile")} /> : <button className="btn btn-primary btn-sm chead-login" onClick={() => openAuth()}><User size={15} /><span className="hide-xs">Se connecter</span></button>}
          </div>
        </div>
      </header>
      <DemoBanner />
      <main className="cmain" key={route.name + JSON.stringify(route.params || {})}>{page}</main>
      <footer className="cfoot">
        <div><Logo size={18} /><p>Tout ce qui débarque, au même endroit.</p><button className="link" onClick={() => go("how")}>Comment ça marche ?</button><button className="link" onClick={() => go("signup")}>Vous êtes commerçant ? Inscrire mon commerce</button><InstallLink /><DemoLink /></div>
        <LegalLinks className="cfoot-legal" />
        <p className="muted small">Prix et disponibilités sont déclarés par les commerçants. Contact : <a href="mailto:contact@arrivagenc.com">contact@arrivagenc.com</a></p>
      </footer>
      <nav className="bottomnav show-md">
        {mobile.map((x: any) => x.fab
          ? <button key={x.n} className={cx("bn-search", msearch && "is-on")} onClick={() => setMsearch(true)} aria-label="Rechercher"><span className="bn-fab"><x.i size={24} strokeWidth={2.4} /></span><span>{x.l}</span></button>
          : <button key={x.n} className={cx(isActive(x.n) && "is-on")} onClick={() => go(x.n, {})}><span className="bn-ico"><x.i size={20} strokeWidth={isActive(x.n) ? 2.3 : 1.8} />{x.badge ? <span className="badge">{x.badge}</span> : null}</span><span>{x.l}</span></button>)}
      </nav>
      <InstallBanner />
      <NotificationsPanel open={notif} onClose={() => setNotif(false)} />
      <LocationPicker open={loc} onClose={() => setLoc(false)} />
      <Modal open={msearch} onClose={() => setMsearch(false)} title="Rechercher" side>
        <SearchBox autoFocus onDone={() => setMsearch(false)} />
        <p className="muted small" style={{ marginTop: 14 }}>Produit, marque, commerce, catégorie ou mot-clé.</p>
      </Modal>
    </div>
  );
}

function DemoLink() {
  const d = useDemo();
  return d.on ? null : <button className="link muted-link" onClick={() => d.setOn(true)}>Voir un aperçu avec des exemples</button>;
}

// ---------- Commerçant ----------
function MerchantShell(props: any) {
  const { s } = useStore();
  const me = useMe();
  if (!me) return <div className="shell-c"><main className="cmain"><MerchantSignup /></main></div>;
  return <MerchantShellIn {...props} />;
}
function MerchantShellIn({ route, go }: any) {
  const { s, mutate, toast } = useStore();
  const me = useMe();
  const plan = planById(me.plan);
  // Employé connecté avec son propre compte : ses droits dépendent de son rôle. Propriétaire : « Voir comme » un employé (aperçu).
  const employee = s.me?.role !== "admin" && me.ownerId !== s.me?.id ? myStaffRow(s, me.id) : undefined;
  const acting = employee || (s.actAs ? s.staff.find((x) => x.id === s.actAs && x.merchantId === me.id) : undefined);
  const resNew = s.reservations.filter((r) => r.merchantId === me.id && r.merchantUnread).length;
  const checks = useMerchantChecks(me.id);
  const toCheck = s.products.filter((p) => p.merchantId === me.id && needsAction(checksFor(checks, p), p)).length;
  const modUnread = s.reports.filter((r) => r.merchantUnread && s.products.find((p) => p.id === r.productId)?.merchantId === me.id).length;
  const items: any[] = [
    { n: "dashboard", l: "Accueil", s: "Accueil", i: LayoutDashboard },
    { n: "posts", l: "Publications", s: "Publications", i: Package, badge: toCheck },
    { n: "publish", l: "Publier", s: "Publier", i: Plus, cta: true },
    { n: "import", l: "Import", s: "Import", i: FileSpreadsheet, lock: !plan.can.bulkImport },
    ...(plan.can.live ? [{ n: "live", l: "Stock en direct", s: "En direct", i: Radio }] : []),
    { n: "demand", l: "Demande", s: "Demande", i: Target, lock: !plan.can.demand },
    { n: "wanted", l: "Recherchés", s: "Recherchés", i: PackageSearch },
    // Réservations supprimées le 27/11/2026 : l'entrée ne reste que pour consulter d'anciennes réservations
    ...(s.reservations.some((r) => r.merchantId === me.id) ? [{ n: "reservations", l: "Réservations", s: "Réservations", i: ShoppingBag, badge: resNew }] : []),
    { n: "reviews", l: "Avis", s: "Avis", i: Star },
    { n: "moderation", l: "Modération", s: "Modération", i: ShieldCheck, badge: modUnread },
        { n: "plans", l: "Forfaits", s: "Forfaits", i: Crown },
    { n: "team", l: "Équipe", s: "Équipe", i: UsersIco, lock: !plan.can.team },
    { n: "shop", l: "Ma fiche", s: "Ma fiche", i: Settings },
  ].filter((x) => !acting || ROUTE_PERM[x.n] == null || roleCan(acting.role, ROUTE_PERM[x.n]!));
  // 4e onglet du bas : « Demande » si le forfait l'inclut, sinon « Recherchés » (gratuit) plutôt qu'une page verrouillée
  const bnMain = plan.can.demand ? BN_MAIN : BN_MAIN.map((n) => n === "demand" ? "wanted" : n);
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [route.name]);
  const blocked = acting && ROUTE_PERM[route.name] != null && !roleCan(acting.role, ROUTE_PERM[route.name]!);
  const page = blocked ? <NoAccess member={acting!} /> : (() => {
    switch (route.name) {
      case "import": return <ImportPage />;
      case "live": return plan.can.live ? <LiveStockPage /> : <MerchantDashboard />;
      case "team": return <TeamPage />;
      case "posts": return <PostsPage params={route.params} />;
      case "publish": return <PublishPage params={route.params} key={route.params?.id || "new"} />;
      case "demand": return <DemandPage />;
      case "wanted": return <MerchantWantedPage me={me} />;
      case "plans": return <PlansPage />;
      case "shop": return <ShopProfile />;
      case "moderation": return <MerchantModeration />;
      case "theme": return <ThemeSettings />;
      case "reservations": return <MerchantReservations merchantId={me.id} />;
      case "reviews": return <MerchantReviews merchantId={me.id} />;
      default: return <MerchantDashboard />;
    }
  })();
  const switcher = (
    <label className="mswitch">
      <MerchantLogo m={me} size={34} />
      <div><span className="micro">{s.me?.role === "admin" ? "Commerce affiché" : "Mon commerce"}</span><select id="merchant-switch" value={me.id} onChange={(e) => { mutate((d) => { d.currentMerchant = e.target.value; d.actAs = null; }); go("dashboard"); }} aria-label="Commerce">{(s.me?.role === "admin" ? s.merchants : myMerchants(s)).filter((m) => m.status !== "rejected").map((m) => <option key={m.id} value={m.id}>{m.name}{m.status === "pending" ? " (en attente)" : m.status === "suspended" ? " (suspendu)" : ""}</option>)}</select></div>
      <ChevronDown size={14} />
    </label>
  );
  return (
    <div className="shell-side">
      <aside className="side hide-md">
        <div className="side-logo"><Logo size={22} light /><span className="side-tag">Pro</span></div>
        {switcher}
        <nav className="side-nav">
          {items.map((x) => <button key={x.n} className={cx(route.name === x.n && "is-on", x.cta && "side-cta")} onClick={() => go(x.n, {})}><x.i size={18} />{x.l}{x.lock && <Crown size={13} className="side-lock" />}{x.badge ? <span className="side-badge">{x.badge}</span> : null}</button>)}
        </nav>
        <div className="side-foot"><span className={cx("plan-badge", `plan-${plan.id}`)}>{plan.name}</span><span className="micro">{me.status === "pending" ? "En attente de validation" : me.status === "suspended" ? "Suspendu" : "En ligne"}</span></div>
      </aside>
      <div className="side-main">
        <div className="mtop show-md">{switcher}</div>
        {employee ? <div className="actas"><UsersIco size={16} /><span>Vous êtes connecté comme <b>{roleName(employee.role)}</b> de {me.name}. Certaines pages sont réservées au propriétaire.</span></div> : acting && <ActAsBanner member={acting} />}
        <main key={route.name + (route.params?.id || "")}>{page}</main>
      </div>
      <nav className="bottomnav show-md">
        {items.filter((x) => bnMain.includes(x.n)).map((x) => <button key={x.n} className={cx(route.name === x.n && "is-on", x.cta && "bn-cta")} onClick={() => go(x.n, {})}><span className="bn-ico"><x.i size={20} />{x.badge ? <span className="badge">{x.badge}</span> : null}</span><span>{x.s}</span></button>)}
        <MoreButton items={items.filter((x) => !bnMain.includes(x.n))} route={route} onOpen={() => setMore(true)} />
      </nav>
      <MoreSheet open={more} onClose={() => setMore(false)} groups={groupItems(items.filter((x) => !bnMain.includes(x.n)), MERCHANT_GROUPS)} active={route.name} go={go} />
    </div>
  );
}

// Barre du bas sur mobile : 4 pages principales + « Plus » qui ouvre toutes les autres, rangées par thème
const ME_PAGES = ["me", "alerts", "favorites", "profile", "orders"];
const BN_MAIN = ["dashboard", "posts", "publish", "demand"];
const ADMIN_MAIN = ["overview", "merchants", "reports", "reviews"];
const MERCHANT_GROUPS: [string, string[]][] = [["Ma boutique", ["shop", "live", "import", "reviews"]], ["Clients", ["demand", "wanted", "moderation", "reservations"]], ["Compte", ["plans", "team"]]];
const ADMIN_GROUPS: [string, string[]][] = [["Plateforme", ["users", "posts", "categories", "wanted", "checks"]], ["Outils", ["finance", "ideas", "fetes"]]];
function groupItems(items: any[], groups: [string, string[]][]) {
  return groups.map(([title, names]) => ({ title, items: names.map((n) => items.find((x) => x.n === n)).filter(Boolean) })).filter((g) => g.items.length);
}
function MoreButton({ items, route, onOpen }: any) {
  const badge = items.reduce((a: number, x: any) => a + (x.badge || 0), 0);
  const on = items.some((x: any) => x.n === route.name);
  return <button className={cx(on && "is-on")} onClick={onOpen} aria-haspopup="dialog"><span className="bn-ico"><LayoutGrid size={20} />{badge > 0 && <span className="badge">{badge}</span>}</span><span>Plus</span></button>;
}

// ---------- Administrateur ----------
function AdminShell({ route, go }: any) {
  const { s } = useStore();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [route.name]);
  const open = s.reports.filter((r) => r.status === "open" || r.status === "fixed").length;
  const items: any[] = [
    { n: "overview", l: "Vue d'ensemble", s: "Accueil", i: LayoutDashboard }, { n: "finance", l: "Simulateur financier", s: "Finances", i: Calculator },
    { n: "merchants", l: "Commerçants", s: "Commerces", i: Store, badge: s.merchants.filter((m) => m.status === "pending").length + planRequests(s.merchants).length }, { n: "users", l: "Utilisateurs", i: Users }, { n: "posts", l: "Publications", i: Package },
    { n: "categories", l: "Catégories", i: Layers }, { n: "reports", l: "Signalements", s: "Signalés", i: Flag, badge: open },
    { n: "wanted", l: "Produits recherchés", i: PackageSearch },
    { n: "checks", l: "Retours magasin", i: StoreCheckIco },
    { n: "ideas", l: "Idées", i: Lightbulb },
    { n: "fetes", l: "Thèmes de fêtes", s: "Fêtes", i: PartyPopper },
    { n: "reviews", l: "Avis clients", s: "Avis", i: Star, badge: s.reviews.filter((r) => r.status === "pending").length },
  ];
  const page = (() => {
    switch (route.name) {
      case "finance": return <FinanceSimulator />;
      case "merchants": return <AdminMerchantsPage params={route.params} key={route.params?.tab || ""} />;
      case "users": return <AdminUsers params={route.params} />;
      case "posts": return <AdminPosts params={route.params} />;
      case "categories": return <AdminCategories />;
      case "reports": return <AdminReports params={route.params} />;
      case "wanted": return <AdminWantedPage />;
      case "checks": return <AdminChecksPage />;
      case "fetes": return <AdminFetesPage />;
      case "ideas": return <AdminIdeasPage />;
      case "merchant": return <AdminMerchantDetail id={route.params?.id} />;
      case "reviews": return <AdminReviews params={route.params} />;
      case "theme": return <ThemeSettings />;
      default: return <AdminOverview />;
    }
  })();
  return (
    <div className="shell-side shell-admin">
      <aside className="side hide-md">
        <div className="side-logo"><Logo size={22} light /><span className="side-tag">Admin</span></div>
        <nav className="side-nav">{items.map((x) => <button key={x.n} className={cx((route.name === x.n || (x.n === "merchants" && route.name === "merchant")) && "is-on")} onClick={() => go(x.n)}><x.i size={18} />{x.l}{x.badge ? <span className="side-badge">{x.badge}</span> : null}</button>)}</nav>
        <div className="side-foot"><ShieldCheck size={14} /><span className="micro">Espace administrateur</span></div>
      </aside>
      <div className="side-main">
        <AdminSearch />
        <main key={route.name + JSON.stringify(route.params || {})}>{page}</main>
      </div>
      <nav className="bottomnav show-md">
        {items.filter((x) => ADMIN_MAIN.includes(x.n)).map((x) => { const on = route.name === x.n || (x.n === "merchants" && route.name === "merchant"); return <button key={x.n} className={cx(on && "is-on")} onClick={() => go(x.n)}><span className="bn-ico"><x.i size={20} />{x.badge ? <span className="badge">{x.badge}</span> : null}</span><span>{x.s || x.l}</span></button>; })}
        <MoreButton items={items.filter((x) => !ADMIN_MAIN.includes(x.n))} route={route} onOpen={() => setMore(true)} />
      </nav>
      <MoreSheet open={more} onClose={() => setMore(false)} groups={groupItems(items.filter((x) => !ADMIN_MAIN.includes(x.n)), ADMIN_GROUPS)} active={route.name} go={go} />
    </div>
  );
}

function App() {
  // Au chargement, l'adresse (#/produit/…) prime ; sans adresse, on arrive sur l'accueil client.
  const [ui, setUi] = useState<any>(() => {
    const u = loadUI();
    const h = fromHash(location.hash);
    return h ? { mode: h.mode, routes: { ...u.routes, [h.mode]: h.route } } : { mode: "consumer", routes: { ...u.routes, consumer: DEFAULT_ROUTE.consumer } };
  });
  useEffect(() => { try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch {} }, [ui]);
  const { s } = useStore();
  const allowed = (m: Mode) => m === "consumer" || (m === "admin" ? s.me?.role === "admin" : !!s.me && (s.me.role === "admin" || myMerchants(s).length > 0 || m === "merchant"));
  const mode: Mode = s.ready && allowed(ui.mode) ? ui.mode : "consumer";
  const route: Route = ui.routes[mode] || DEFAULT_ROUTE[mode];
  // Historique du navigateur : chaque changement de page ajoute une entrée, le bouton retour (navigateur ou téléphone) revient à la page précédente.
  const nextNav = useRef<"push" | "replace">("replace");
  const pendingScroll = useRef<number | null>(null);
  const navigate = (fn: (u: any) => any) => {
    try { history.replaceState({ ...(history.state || {}), scroll: window.scrollY }, ""); } catch {}
    nextNav.current = "push";
    setUi(fn);
    window.scrollTo({ top: 0, behavior: "instant" as any });
  };
  const go = (name: string, params?: any) => navigate((u: any) => ({ ...u, routes: { ...u.routes, [mode]: { name, params } } }));
  const setMode = (m: Mode, r?: Route) => navigate((u: any) => ({ mode: m, routes: { ...u.routes, ...(r ? { [m]: r } : {}) } }));
  const back = () => {
    if ((history.state?.depth || 0) > 0) { history.back(); return; }
    nextNav.current = "replace";
    setUi((u: any) => ({ ...u, routes: { ...u.routes, [mode]: DEFAULT_ROUTE[mode] } }));
    window.scrollTo({ top: 0 });
  };
  useEffect(() => {
    if (!s.ready) return; // attendre de savoir qui est connecté avant de réécrire l'adresse (sinon un lien #/admin/… serait perdu)
    const h = toHash(mode, route);
    const kind = nextNav.current; nextNav.current = "replace";
    if ((location.hash || "#/") === h) return;
    const url = h === "#/" ? location.pathname + location.search : h; // accueil : adresse propre, sans « #/ »
    try {
      if (kind === "push") history.pushState({ depth: (history.state?.depth || 0) + 1 }, "", url);
      else history.replaceState({ ...(history.state || {}), depth: history.state?.depth || 0 }, "", url);
    } catch {}
    if (kind === "push") reloadIfStale();
  }, [s.ready, mode, route, ui]);
  useEffect(() => {
    try { history.scrollRestoration = "manual"; } catch {}
    const onPop = () => {
      const h = fromHash(location.hash);
      const target = h || { mode: "consumer" as Mode, route: DEFAULT_ROUTE.consumer };
      nextNav.current = "replace";
      pendingScroll.current = typeof history.state?.scroll === "number" ? history.state.scroll : 0;
      setUi((u: any) => ({ mode: target.mode, routes: { ...u.routes, [target.mode]: target.route } }));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    if (pendingScroll.current == null) return;
    const y = pendingScroll.current; pendingScroll.current = null;
    requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo({ top: y, behavior: "instant" as any })));
  }, [ui]);
  const fete = useFete();
  const festive = useApplyTheme(mode, fete.fete, fete.preview);
  useApplyFete(festive ? fete.fete : null);
  const standby = useStandby();
  const blockGate = useBlockGate();
  if (standby.loading || (!s.ready && ui.mode !== "consumer")) return <StandbySplash />; // Pro et Admin : attendre de savoir qui est connecté
  if (blockGate) return <NavCtx.Provider value={{ mode, route, go, back, setMode }}><BlockedPage /><Toasts /><AuthModal /></NavCtx.Provider>;
  if (standby.gate) return <NavCtx.Provider value={{ mode, route, go, back, setMode }}><StandbyPage /><Toasts /><AuthModal /></NavCtx.Provider>;
  return (
    <NavCtx.Provider value={{ mode, route, go, back, setMode }}>
      <StandbyAdminBar go={() => { setMode("admin", { name: "overview" }); }} />
      <FetePreviewBar />
      <div className={cx("app", `mode-${mode}`, !(s.me && (s.me.role === "admin" || myMerchants(s).length > 0)) && "no-bar")}>
        <SpaceBar mode={mode} setMode={setMode} go={go} route={route} />
        {mode === "consumer" && <DemoProvider><ConsumerShell route={route} go={go} /></DemoProvider>}
        {mode === "merchant" && <MerchantShell route={route} go={go} />}
        {mode === "admin" && <AdminShell route={route} go={go} />}
        <Toasts />
        <AuthModal />
      </div>
    </NavCtx.Provider>
  );
}

createRoot(document.getElementById("root")!).render(<ThemeProvider><StoreProvider><App /></StoreProvider></ThemeProvider>);
