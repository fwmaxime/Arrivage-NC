import { StandbyCard } from "./standby";
import { AdminReservationsPanel } from "./reservations";
import React, { useEffect, useMemo, useState } from "react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, AreaChart, Area, XAxis, YAxis, CartesianGrid } from "recharts";
import { Users, Store, Package, BellRing, Search, Wallet, Flag, Check, Ban, Eye, EyeOff, Star, Trash2, ShieldCheck, Activity as ActIcon, Megaphone, RotateCcw, Info, Calculator } from "lucide-react";
import { DemandRaw, useStore } from "./store";
import { useNav } from "./nav";
import { CATEGORIES, PLANS, plansFor, planById, catById, fmtXPF, fmtNum, fmtRel, norm, planRequests, pl } from "./data";
import { Btn, IconBtn, Stat, Segmented, StatusPill, ProductVisual, MerchantLogo, Empty, DemoTag, cx, Confirm, Chip, Modal, Field } from "./ui";
import { StatePill } from "./merchant";
import { FilterTag } from "./navkit";

const tipStyle = { background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 10, fontSize: 12, color: "var(--fg)" };
const PCOL: Record<string, string> = { free: "#D9D4C7", starter: "var(--ch-c)", business: "var(--c1)", premium: "var(--ch-acc)" };

// « À traiter » : tout ce qui attend une action de l'équipe, en un coup d'œil
function ToDo() {
  const { s } = useStore();
  const { go } = useNav();
  const items = [
    { n: s.merchants.filter((m) => m.status === "pending").length, l: "inscription de commerce à valider", lp: "inscriptions de commerce à valider", run: () => go("merchants", { tab: "pending" }) },
    { n: planRequests(s.merchants).length, l: "demande de forfait à traiter", lp: "demandes de forfait à traiter", run: () => go("merchants", { tab: "plans" }) },
    { n: s.reports.filter((r) => r.status === "open" || r.status === "fixed").length, l: "signalement ouvert", lp: "signalements ouverts", run: () => go("reports") },
    { n: s.reviews.filter((r) => r.status === "pending").length, l: "avis à modérer", lp: "avis à modérer", run: () => go("reviews") },
  ].filter((x) => x.n > 0);
  if (!items.length) return <div className="todo-card is-empty"><Check size={16} /> Rien à traiter pour le moment.</div>;
  return (
    <div className="todo-card">
      <strong>À traiter</strong>
      <div className="todo-list">{items.map((x) => <button key={x.l} className="todo-item" onClick={x.run}><b>{x.n}</b> {x.n > 1 ? x.lp : x.l}<span aria-hidden>›</span></button>)}</div>
    </div>
  );
}

export function AdminOverview() {
  const { s } = useStore();
  const { go } = useNav();
  const active = s.merchants.filter((m) => m.status === "active");
  const registered = s.merchants.filter((m) => m.status === "active" || m.status === "suspended");
  const pendingN = s.merchants.filter((m) => m.status === "pending").length;
  const mrr = active.reduce((a, m) => a + planById(m.plan).price, 0);
  const dist = PLANS.filter((p) => !p.custom || registered.some((m) => m.plan === p.id)).map((p) => ({ name: p.name, id: p.id, value: registered.filter((m) => m.plan === p.id).length }));
  const published = s.products.filter((p) => p.state === "published").length;
  const { demand } = useStore();
  const [dm, setDm] = useState<DemandRaw | null>(null);
  useEffect(() => { demand().then(setDm); }, []);
  const platformAlerts = dm ? dm.alerts.length : 0;
  const searches = dm ? Object.values(dm.searches).reduce((a, b) => a + Number(b), 0) : 0;
  const usersBase = dm ? dm.users : s.users.length;
  const growth = useMemo(() => Array.from({ length: 12 }, (_, i) => {
    const end = Date.now() - (11 - i) * 7 * 864e5;
    const dt = new Date(end);
    return { w: dt.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }), users: s.users.filter((u) => new Date(u.joinedAt).getTime() <= end).length };
  }), [s.users]);
  const openReports = s.reports.filter((r) => r.status === "open" || r.status === "fixed").length;
  return (
    <div className="page">
      <div className="page-head">
        <div><h1 className="page-title">Supervision de la plateforme</h1><p className="muted">Vue globale de la plateforme ARRIVAGE</p></div>
        <Btn icon={Calculator} variant="outline" onClick={() => go("finance")}>Ouvrir le simulateur</Btn>
      </div>
      <StandbyCard />
      <ToDo />
      <div className="stats">
        <Stat icon={Users} label="Utilisateurs" value={fmtNum(usersBase)} sub="Comptes créés" />
        <Stat icon={Store} label="Commerçants inscrits" value={fmtNum(registered.length)} sub={`${active.length} actif${active.length > 1 ? "s" : ""} · ${registered.length - active.length === 0 ? "aucun suspendu" : `${registered.length - active.length} suspendu${registered.length - active.length > 1 ? "s" : ""}`} · ${pendingN} en attente`} />
        <Stat icon={Package} label="Publications en ligne" value={fmtNum(published)} sub={`${s.products.length} au total`} />
        <Stat icon={BellRing} label="Alertes actives" value={fmtNum(platformAlerts)} />
        <Stat icon={Search} label="Recherches du mois" value={fmtNum(searches)} />
        <Stat icon={Wallet} label="Revenu mensuel théorique" value={fmtXPF(mrr)} sub="Somme des forfaits des commerces actifs" />
      </div>
      <div className="dash-grid">
        <div className="panel panel-chart">
          <div className="panel-head"><div><h3>Croissance de la plateforme</h3><span className="muted small">Comptes cumulés, 12 dernières semaines</span></div></div>
          <div className="chart-h">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={growth} margin={{ top: 10, right: 8, left: -6, bottom: 0 }}>
                <defs><linearGradient id="gU" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--c1)" stopOpacity={0.3} /><stop offset="100%" stopColor="var(--c1)" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis dataKey="w" tick={{ fontSize: 11, fill: "var(--muted)" }} tickLine={false} axisLine={false} minTickGap={20} />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted)" }} tickLine={false} axisLine={false} width={44} />
                <Tooltip contentStyle={tipStyle} formatter={(v: any) => [fmtNum(v), "Utilisateurs"]} />
                <Area type="monotone" dataKey="users" stroke="var(--fg)" strokeWidth={2} fill="url(#gU)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="panel">
          <div className="panel-head"><h3>Répartition des abonnements</h3></div>
          <div className="row" style={{ alignItems: "center", gap: 12 }}>
            <div style={{ width: 130, height: 130 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart><Pie data={dist} dataKey="value" innerRadius={38} outerRadius={60} stroke="none" paddingAngle={2}>{dist.map((d) => <Cell key={d.id} fill={PCOL[d.id]} />)}</Pie><Tooltip contentStyle={tipStyle} /></PieChart>
              </ResponsiveContainer>
            </div>
            <div className="legend-list">{dist.map((d) => <div key={d.id}><i style={{ background: PCOL[d.id] }} />{d.name}<b>{d.value}</b></div>)}</div>
          </div>
        </div>
        <div className="panel">
          <div className="panel-head"><h3>À traiter</h3></div>
          <div className="todo">
            <button onClick={() => go("reports")}><Flag size={16} /><span>{pl(openReports, "signalement à traiter", "signalements à traiter")} · {s.reports.filter((r) => r.status === "waiting").length} en attente du commerce</span></button>
            <button onClick={() => go("merchants")}><ShieldCheck size={16} /><span>{pl(pendingN, "inscription à valider", "inscriptions à valider")} · {pl(registered.filter((m) => !m.verified).length, "commerce non vérifié", "commerces non vérifiés")}</span></button>
            <button onClick={() => go("posts")}><EyeOff size={16} /><span>{pl(s.products.filter((p) => p.state === "hidden").length, "publication masquée", "publications masquées")}</span></button>
          </div>
        </div>
        <AdminReservationsPanel />
        <div className="panel">
          <div className="panel-head"><h3>Activité récente</h3><span className="muted small">tous espaces</span></div>
          <div className="feed">
            {s.activity.slice(0, 8).map((a) => <div key={a.id} className="feed-row"><span className={cx("feed-dot", `feed-${a.space === "commerçant" ? "m" : a.space === "admin" ? "a" : "c"}`)} /><div><span>{a.text}</span><em>{a.space} · {fmtRel(a.at)}</em></div></div>)}
            {!s.activity.length && <Empty title="Aucune activité" />}
          </div>
        </div>
      </div>
      <ResetSiteCard />
    </div>
  );
}

// Remise à zéro avant l'ouverture officielle : efface toutes les données, garde les comptes, réglages et catégories
const RESET_WORD = "REMETTRE A ZERO";
function ResetSiteCard() {
  const { s, adminReset, toast } = useStore();
  const [open, setOpen] = useState(false);
  const [txt, setTxt] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const close = () => { setOpen(false); setTxt(""); setErr(""); };
  const ok = norm(txt).replace(/\s+/g, " ").trim().toUpperCase() === RESET_WORD;
  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ok) return setErr(`Tapez ${RESET_WORD} pour confirmer.`);
    setBusy(true); const r = await adminReset(RESET_WORD); setBusy(false);
    if (r) return setErr(r);
    close(); toast("Site remis à zéro : il est prêt pour l'ouverture", "ok");
  };
  return (
    <section className="panel reset-card">
      <div className="panel-head"><h3>Remettre le site à zéro</h3></div>
      <p className="muted small" style={{ marginTop: 0 }}>Avant l'ouverture officielle : efface tous les commerces, annonces, avis, signalements, recherches, retours magasin, statistiques et l'historique. Les comptes, les réglages et les catégories sont gardés.</p>
      <Btn variant="danger" icon={RotateCcw} onClick={() => setOpen(true)}>Remettre le site à zéro</Btn>
      {open && (
        <Modal open onClose={close} title="Remettre le site à zéro ?">
          <form className="form" onSubmit={run} noValidate>
            <p style={{ marginTop: 0 }}><strong>Toutes les données du site seront effacées définitivement</strong>, sur le site officiel et sur le site de test. Cette action ne peut pas être annulée.</p>
            <p className="banner-warn" style={{ margin: 0 }}><Info size={15} /> {pl(s.merchants.length, "commerce", "commerces")} et {pl(s.products.length, "annonce", "annonces")} seront supprimés, avec les avis, signalements, recherches, retours magasin, statistiques et l'historique.</p>
            <p className="muted small" style={{ margin: 0 }}>Gardés : tous les comptes (les commerçants redeviennent clients), les comptes admin, les alertes des clients, les réglages et les catégories. Les favoris et commerces suivis sont vidés.</p>
            <Field label={`Pour confirmer, tapez ${RESET_WORD}`} htmlFor="adm-reset"><input id="adm-reset" autoComplete="off" autoCapitalize="characters" value={txt} onChange={(e) => setTxt(e.target.value)} /></Field>
            {err && <p className="field-err">{err}</p>}
            <div className="row-end"><Btn variant="ghost" onClick={close}>Annuler</Btn><Btn type="submit" variant="danger" icon={RotateCcw} disabled={busy || !ok}>{busy ? "Effacement…" : "Tout effacer"}</Btn></div>
          </form>
        </Modal>
      )}
    </section>
  );
}

export function AdminMerchants({ embedded }: { embedded?: boolean }) {
  const { s, mutate, toast, log } = useStore();
  const { go } = useNav();
  const [q, setQ] = useState("");
  const [del, setDel] = useState<{ kind: "merchant"; id: string; name: string; extra?: string } | null>(null);
  const list = s.merchants.filter((m) => (m.status === "active" || m.status === "suspended") && (!q || norm(m.name + m.commune).includes(norm(q))));
  const upd = (id: string, fn: (m: any) => void, msg: string) => { mutate((d) => { const m = d.merchants.find((x) => x.id === id)!; fn(m); log(d, msg, "admin"); }); toast(msg); };
  return (
    <div className={embedded ? "" : "page"}>
      {!embedded && <div className="page-head"><div><h1 className="page-title">Comptes commerçants et abonnements</h1></div></div>}
      <div className="search search-inline" style={{ maxWidth: 360, marginBottom: 16 }}><Search size={18} className="search-ico" /><input id="am-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un commerce" aria-label="Rechercher" /></div>
      <div className="table-scroll panel p0">
        <table className="admin-table">
          <thead><tr><th>Commerce</th><th>Commune</th><th>Forfait</th><th>Publications</th><th>Commandes</th><th>Vérifié</th><th>Statut</th><th></th></tr></thead>
          <tbody>
            {list.map((m) => (
              <tr key={m.id} className={cx(m.status !== "active" && "is-muted")}>
                <td><button className="cell-id cell-link" onClick={() => go("merchant", { id: m.id })} title="Voir la fiche détaillée"><MerchantLogo m={m} size={30} /><div><strong>{m.name}</strong><span className="muted small">inscrit le {new Date(m.joinedAt).toLocaleDateString("fr-FR")}</span></div></button></td>
                <td>{m.commune}</td>
                <td><select id={"pl-" + m.id} className="select select-sm" value={m.plan} onChange={(e) => upd(m.id, (x) => { x.plan = e.target.value; x.planRequest = null; x.planRequestAt = null; }, `${m.name} : forfait ${planById(e.target.value).name} (admin)`)} aria-label="Forfait">{plansFor(m.plan).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>{m.planRequest && m.planRequest !== m.plan && <div className="micro warn-txt">Demande : {planById(m.planRequest).name}</div>}</td>
                <td>{s.products.filter((p) => p.merchantId === m.id && p.state === "published").length}</td>
                <td>{(() => { const rs = s.reservations.filter((r) => r.merchantId === m.id); const v = rs.filter((r) => r.status !== "cancelled" && r.status !== "refunded").reduce((a, r) => a + r.total, 0); return rs.length ? <div className="cell-stack"><b>{rs.length}</b><span className="muted small">{fmtXPF(v)}</span></div> : <span className="muted">0</span>; })()}</td>
                <td><button className={cx("tgl", m.verified && "is-on")} onClick={() => upd(m.id, (x) => (x.verified = !x.verified), `${m.name} ${m.verified ? "n'est plus vérifié" : "vérifié"}`)}>{m.verified ? <><ShieldCheck size={14} /> Vérifié</> : "Non vérifié"}</button></td>
                <td>{m.status === "active" ? <span className="pill pill-sm pill-green"><i />Actif</span> : <span className="pill pill-sm pill-red"><i />Suspendu</span>}</td>
                <td className="cell-actions">
                  <Btn size="sm" variant="outline" icon={Eye} onClick={() => go("merchant", { id: m.id })}>Fiche</Btn>
                  {m.status === "active"
                    ? <Btn size="sm" variant="ghost" icon={Ban} onClick={() => upd(m.id, (x) => (x.status = "suspended"), `${m.name} suspendu : ses publications sont retirées du catalogue`)}>Suspendre</Btn>
                    : <Btn size="sm" variant="ghost" icon={Check} onClick={() => upd(m.id, (x) => (x.status = "active"), `${m.name} réactivé`)}>Réactiver</Btn>}
                  <IconBtn icon={Trash2} label="Supprimer le commerce" onClick={() => { const n = s.products.filter((p) => p.merchantId === m.id).length; setDel({ kind: "merchant", id: m.id, name: m.name, extra: n ? (n > 1 ? `${n} annonces seront supprimées avec lui.` : "1 annonce sera supprimée avec lui.") : undefined }); }} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <AdminDeleteModal target={del} onClose={() => setDel(null)} />
    </div>
  );
}

// Suppression définitive d'un commerce ou d'un compte, avec saisie de confirmation
export function AdminDeleteModal({ target, onClose, onDone }: { target: { kind: "merchant" | "user"; id: string; name: string; extra?: string } | null; onClose: () => void; onDone?: () => void }) {
  const { adminDelete, toast } = useStore();
  const [txt, setTxt] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { setTxt(""); setErr(""); }, [target?.id]);
  if (!target) return null;
  const isM = target.kind === "merchant";
  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    if (txt.trim().toUpperCase() !== "SUPPRIMER") return setErr("Tapez SUPPRIMER pour confirmer.");
    setBusy(true); const r = await adminDelete(target.kind, target.id); setBusy(false);
    if (r) return setErr(r);
    toast(isM ? `Commerce « ${target.name} » supprimé` : `Compte « ${target.name} » supprimé`, "info");
    onClose(); onDone?.();
  };
  return (
    <Modal open onClose={onClose} title={isM ? "Supprimer ce commerce" : "Supprimer ce compte"}>
      <form className="form" onSubmit={run} noValidate>
        <p style={{ marginTop: 0 }}><strong>{target.name}</strong> sera supprimé définitivement. Cette action ne peut pas être annulée.</p>
        <p className="muted small" style={{ margin: 0 }}>{isM
          ? "Ses annonces, son équipe, ses avis et les signalements liés seront effacés. Le propriétaire garde son compte client."
          : "Son compte, ses favoris, alertes et avis seront effacés, ainsi que ses commerces et leurs annonces."}</p>
        {target.extra && <p className="banner-warn" style={{ margin: 0 }}><Info size={15} /> {target.extra}</p>}
        <p className="muted small" style={{ margin: 0 }}>Pour simplement retirer temporairement, préférez {isM ? "« Suspendre »" : "« Bloquer »"}.</p>
        <Field label="Pour confirmer, tapez SUPPRIMER" htmlFor="adm-del"><input id="adm-del" autoComplete="off" value={txt} onChange={(e) => setTxt(e.target.value)} /></Field>
        {err && <p className="field-err">{err}</p>}
        <div className="row-end"><Btn variant="ghost" onClick={onClose}>Annuler</Btn><Btn type="submit" variant="danger" icon={Trash2} disabled={busy}>{busy ? "Suppression…" : "Supprimer définitivement"}</Btn></div>
      </form>
    </Modal>
  );
}

export function AdminUsers({ params }: { params?: any } = {}) {
  const { s, mutate, toast, log } = useStore();
  const [del, setDel] = useState<any>(null);
  const [q, setQ] = useState(params?.q || "");
  const ROLE: Record<string, string> = { client: "Client", merchant: "Commerçant", admin: "Admin" };
  const list = s.users.filter((u) => !q || norm(u.label + " " + u.email).includes(norm(q))).sort((a, b) => +new Date(b.joinedAt) - +new Date(a.joinedAt));
  return (
    <div className="page">
      <div className="page-head"><div><h1 className="page-title">Utilisateurs</h1><p className="muted">{pl(s.users.length, "compte", "comptes")}. Un compte bloqué est déconnecté dans les secondes qui suivent et ne peut plus accéder au site, ni avec ce compte ni depuis cet appareil.</p></div></div>
      <div className="search search-inline" style={{ maxWidth: 360, marginBottom: 16 }}><Search size={18} className="search-ico" /><input id="au-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom ou e-mail" aria-label="Rechercher" /></div>
      <div className="table-scroll panel p0">
        <table className="admin-table">
          <thead><tr><th>Compte</th><th>Rôle</th><th>Commune</th><th>Inscription</th><th>Alertes</th><th>Favoris</th><th>Statut</th><th></th></tr></thead>
          <tbody>
            {!list.length && <tr><td colSpan={8} className="muted">Aucun compte pour l'instant.</td></tr>}
            {list.map((u) => (
              <tr key={u.id} className={cx(u.status === "blocked" && "is-muted")}>
                <td><strong>{u.label}</strong><div className="muted small sel">{u.email}</div></td><td>{ROLE[u.role] || u.role}</td><td>{u.commune || "—"}</td><td>{fmtRel(u.joinedAt)}</td><td>{u.alerts}</td><td>{u.favorites}</td>
                <td>{u.status === "active" ? <span className="pill pill-sm pill-green"><i />Actif</span> : <span className="pill pill-sm pill-red"><i />Bloqué</span>}</td>
                <td className="cell-actions">{u.id !== s.me?.id && u.role !== "admin" && <Btn size="sm" variant="ghost" icon={u.status === "active" ? Ban : Check} onClick={() => { mutate((d) => { const x = d.users.find((y) => y.id === u.id)!; x.status = x.status === "active" ? "blocked" : "active"; log(d, `${u.label} ${x.status === "blocked" ? "bloqué" : "débloqué"}`, "admin"); }); toast(u.status === "active" ? `${u.label} bloqué` : `${u.label} débloqué`); }}>{u.status === "active" ? "Bloquer" : "Débloquer"}</Btn>}
                  {u.id !== s.me?.id && u.role !== "admin" && <IconBtn icon={Trash2} label="Supprimer le compte" onClick={() => { const shops = s.merchants.filter((m: any) => m.ownerId === u.id).map((m) => m.name); setDel({ kind: "user", id: u.id, name: u.label, extra: shops.length ? `Ce compte possède ${shops.length > 1 ? "les commerces" : "le commerce"} ${shops.join(", ")}, qui ${shops.length > 1 ? "seront supprimés" : "sera supprimé"} aussi.` : undefined }); }} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <AdminDeleteModal target={del} onClose={() => setDel(null)} />
    </div>
  );
}

export function AdminPosts({ params }: { params?: any } = {}) {
  const { s, mutate, toast, log } = useStore();
  const { setMode, go } = useNav();
  const [q, setQ] = useState(params?.q || "");
  const fm = params?.m ? s.merchants.find((x) => x.id === params.m) : undefined;
  const [tab, setTab] = useState("all");
  const [del, setDel] = useState<any>(null);
  const list = s.products.filter((p) => (!fm || p.merchantId === fm.id) && (tab === "all" || (tab === "featured" ? p.featured || p.sponsored : p.state === tab)) && (!q || norm(p.name + p.brand).includes(norm(q))));
  const upd = (id: string, fn: (p: any) => void, msg: string) => { mutate((d) => { const p = d.products.find((x) => x.id === id)!; fn(p); log(d, msg, "admin"); }); toast(msg); };
  return (
    <div className="page">
      <div className="page-head"><div><h1 className="page-title">Publications et mises en avant</h1><p className="muted">Masquer, mettre à la une ou supprimer une publication. Les mises en avant apparaissent dans le bandeau de l'accueil.</p></div></div>
      <div className="row" style={{ marginBottom: 16, flexWrap: "wrap" }}>
        <Segmented value={tab} onChange={setTab} options={[{ v: "all", l: "Toutes" }, { v: "published", l: "En ligne" }, { v: "hidden", l: "Masquées" }, { v: "featured", l: "Mises en avant" }, { v: "draft", l: "Brouillons" }]} />
        <div className="search search-inline" style={{ maxWidth: 300 }}><Search size={18} className="search-ico" /><input id="ap-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher" aria-label="Rechercher" /></div>
        {fm && <FilterTag label={`Commerce : ${fm.name}`} onClear={() => go("posts", q ? { q } : {})} />}
      </div>
      <div className="posts">
        {!list.length && <Empty icon={Package} title="Aucune publication" />}
        {list.slice(0, 60).map((p) => {
          const m = s.merchants.find((x) => x.id === p.merchantId);
          return (
            <div key={p.id} className="post">
              <span className="post-thumb"><ProductVisual p={p} /></span>
              <div className="post-main">
                <div className="post-title"><strong>{p.name}</strong>{p.featured && <span className="pill pill-sm pill-orange"><i />À la une</span>}{p.sponsored && <span className="sponso sponso-inline">Sponsorisé</span>}</div>
                <div className="post-meta"><StatePill state={p.state} /><StatusPill status={p.status} at={p.arrivedAt} small /><span>{m?.name}</span><span>{fmtXPF(p.price)}</span><span className="muted">{catById(p.category).label}</span></div>
              </div>
              <div className="post-actions">
                {p.state !== "hidden" ? <Btn size="sm" variant="outline" icon={EyeOff} onClick={() => upd(p.id, (x) => (x.state = "hidden"), `Publication masquée : « ${p.name} »`)}>Masquer</Btn>
                  : <Btn size="sm" variant="outline" icon={Eye} onClick={() => upd(p.id, (x) => (x.state = "published"), `Publication rétablie : « ${p.name} »`)}>Rétablir</Btn>}
                <Btn size="sm" variant={p.featured ? "primary" : "ghost"} icon={Star} onClick={() => upd(p.id, (x) => (x.featured = !x.featured), p.featured ? `« ${p.name} » retiré de la une` : `« ${p.name} » mis à la une`)}>{p.featured ? "À la une" : "Mettre à la une"}</Btn>
                {p.sponsored && <Btn size="sm" variant="ghost" icon={Megaphone} onClick={() => upd(p.id, (x) => (x.sponsored = false), `Sponsorisation retirée : « ${p.name} »`)}>Retirer sponso</Btn>}
                <IconBtn icon={Trash2} label="Supprimer" onClick={() => setDel(p)} />
              </div>
            </div>
          );
        })}
      </div>
      <Confirm open={!!del} onClose={() => setDel(null)} danger title="Supprimer définitivement ?" body={`« ${del?.name} » sera supprimé pour tous les espaces.`} confirmLabel="Supprimer"
        onConfirm={() => { const id = del.id; mutate((d) => { d.products = d.products.filter((x) => x.id !== id); d.favorites = d.favorites.filter((x) => x !== id); log(d, `Publication supprimée par la modération : « ${del.name} »`, "admin"); }); toast("Publication supprimée", "info"); }} />
    </div>
  );
}

export function AdminCategories() {
  const { s, mutate, toast } = useStore();
  return (
    <div className="page">
      <div className="page-head"><div><h1 className="page-title">Catégories</h1><p className="muted">Une catégorie désactivée disparaît de l'accueil et du catalogue consommateur.</p></div></div>
      <div className="cat-admin">
        {CATEGORIES.map((c) => {
          const st = s.categories.find((x) => x.id === c.id)!;
          const n = s.products.filter((p) => p.category === c.id && p.state === "published").length;
          return (
            <div key={c.id} className={cx("cat-adm", !st.active && "is-off")}>
              <span className="cat-ico" style={{ background: c.tint }}><c.icon size={18} /></span>
              <div><strong>{c.label}</strong><span className="muted small">{pl(n, "publication", "publications")}</span></div>
              <label className="switch-row"><input type="checkbox" checked={st.active} onChange={() => { mutate((d) => { const x = d.categories.find((y) => y.id === c.id)!; x.active = !x.active; }); toast(st.active ? `${c.label} désactivée` : `${c.label} activée`, "info"); }} aria-label={`Activer ${c.label}`} /><span className="switch" /></label>
            </div>
          );
        })}
      </div>
    </div>
  );
}

