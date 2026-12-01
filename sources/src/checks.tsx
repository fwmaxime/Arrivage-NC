// « Toujours dispo ? » : après son passage en magasin, un client indique sur la fiche produit
// « il en reste », « il n'y en a plus » ou « le prix est faux » (avec le prix vu, en option).
// Le commerçant est prévenu dans son espace Pro (carte « À faire », onglet « Retours clients » de Mes publications)
// et corrige en un geste ; les admins voient tous les retours.
// Côté serveur : supabase/retours-magasin.sql (table « product_checks », fonction « product_check_summary »).
// Anti-abus côté serveur : un retour par client, par produit et par jour ; 20 par jour ; pas sur son propre commerce.
import React, { useEffect, useState } from "react";
import { PackageCheck, PackageX, Tag, Store, Check, Trash2, Info, Pencil } from "lucide-react";
import { fmtXPF, fmtRel, Merchant, Product, isSoon } from "./data";
import { useStore, myMerchants } from "./store";
import { sb } from "./backend";
import { useNav } from "./nav";
import { useDemo } from "./demo";
import { Btn, IconBtn, Modal, Field, Empty, Stat, Confirm, Segmented, cx } from "./ui";
import { isTestSite } from "./standby";

export type CheckKind = "in" | "out" | "price";
export interface Check { id: string; user_id?: string; product_id: string; merchant_id: string; kind: CheckKind; seen_price: number | null; status: "open" | "done"; created_at: string; handled_at?: string | null }
interface Summary { in: number; out: number; price: number; last_in: string | null; last_out: string | null; last_price: string | null }

const MISSING = "Fonction pas encore activée sur le serveur.";
const isMissing = (e: any) => /product_check|schema cache|does not exist|42P01|PGRST20/i.test(String(e?.message || e?.code || ""));
const EV = "arrivage-checks";

export const checksApi = {
  // "missing" : script serveur pas encore lancé → l'encadré reste caché
  async summary(pid: string): Promise<Summary | null | "missing"> {
    if (!sb) return null;
    const { data, error } = await sb.rpc("product_check_summary", { pid });
    if (error) { if (isMissing(error)) return "missing"; console.warn("checks", error.message); return null; }
    return data as Summary;
  },
  // Par commerce, et aussi par produit (retours envoyés depuis un compte admin avant le correctif du 29/11, restés sans commerce)
  async forMerchant(mid: string, pids: string[] = []): Promise<Check[]> {
    if (!sb) return [];
    const ids = pids.filter((x) => /^[\w-]+$/.test(x)).slice(0, 150);
    const q = sb.from("product_checks").select("id,product_id,merchant_id,kind,seen_price,status,created_at,handled_at");
    const { data, error } = await (ids.length ? q.or(`merchant_id.eq.${mid},product_id.in.(${ids.join(",")})`) : q.eq("merchant_id", mid)).eq("status", "open").gt("created_at", new Date(Date.now() - 30 * 864e5).toISOString()).order("created_at", { ascending: false }).limit(300);
    if (error) { if (!isMissing(error)) console.warn("checks", error.message); return []; }
    return data as Check[];
  },
  async all(): Promise<Check[] | null> {
    if (!sb) return [];
    const { data, error } = await sb.from("product_checks").select("*").order("created_at", { ascending: false }).limit(500);
    if (error) { console.warn("checks", error.message); return isMissing(error) ? null : []; }
    return data as Check[];
  },
  // Mes retours du mois en cours (heure de Nouméa) : combien envoyés, combien pris en compte par le commerçant
  async mine(userId: string): Promise<{ n: number; done: number } | null> {
    if (!sb) return null;
    const nc = new Date(Date.now() + 11 * 36e5);
    const from = new Date(Date.UTC(nc.getUTCFullYear(), nc.getUTCMonth(), 1) - 11 * 36e5).toISOString();
    const { data, error } = await sb.from("product_checks").select("status").eq("user_id", userId).gte("created_at", from).limit(1000);
    if (error) return null;
    return { n: data.length, done: data.filter((x: any) => x.status === "done").length };
  },
  async done(pid: string, kinds: CheckKind[]) {
    if (!sb) return;
    const { error } = await sb.from("product_checks").update({ status: "done" }).eq("product_id", pid).eq("status", "open").in("kind", kinds);
    if (error) console.warn("checks", error.message);
    window.dispatchEvent(new Event(EV));
  },
};

// ---------- Page « Moi » : ce que mes retours ont apporté ----------
export function MyHelpCard() {
  if (!isTestSite()) return null; // à l'essai sur le site de test seulement
  return <MyHelp />;
}
function MyHelp() {
  const { s } = useStore();
  const demo = useDemo();
  const [r, setR] = useState<{ n: number; done: number } | null>(null);
  useEffect(() => { setR(null); if (s.me && !demo.on) checksApi.mine(s.me.id).then(setR); }, [s.me?.id, demo.on]);
  if (!r || !r.n) return null;
  return (
    <div className="myhelp" role="status">
      <span className="myhelp-n">{r.n}</span>
      <div>
        <strong>{r.n > 1 ? `retours en magasin ce mois-ci` : `retour en magasin ce mois-ci`}</strong>
        <span className="muted small">{r.done ? `${r.done > 1 ? `${r.done} ont permis` : "1 a permis"} à un commerçant de mettre son annonce à jour. ` : ""}Merci, vous aidez les autres clients à ne pas se déplacer pour rien.</span>
      </div>
    </div>
  );
}

// ---------- Fiche produit (client) ----------
const OPTIONS: { k: CheckKind; l: string; sub: string; icon: any }[] = [
  { k: "in", l: "Il en reste", sub: "Je l'ai vu en rayon", icon: PackageCheck },
  { k: "out", l: "Il n'y en a plus", sub: "Introuvable en magasin", icon: PackageX },
  { k: "price", l: "Le prix est faux", sub: "Le prix en magasin est différent", icon: Tag },
];

function summaryLine(sm: Summary | null): { tone: "ok" | "warn"; text: string } | null {
  if (!sm) return null;
  const lastIn = sm.last_in ? +new Date(sm.last_in) : 0, lastOut = sm.last_out ? +new Date(sm.last_out) : 0;
  if (sm.out && lastOut >= lastIn) return { tone: "warn", text: `${sm.out > 1 ? `${sm.out} clients ne l'ont pas trouvé` : "Un client ne l'a pas trouvé"} en magasin, ${fmtRel(sm.last_out!)}` };
  if (sm.in) return { tone: "ok", text: `Vu en rayon par ${sm.in > 1 ? `${sm.in} clients` : "un client"}, ${fmtRel(sm.last_in!)}` };
  if (sm.price) return { tone: "warn", text: `${sm.price > 1 ? `${sm.price} clients signalent` : "Un client signale"} un prix différent en magasin` };
  return null;
}

export function StoreCheck({ p, m }: { p: Product; m: Merchant }) {
  const { s, toast, requireAccount } = useStore();
  const demo = useDemo();
  const [sm, setSm] = useState<Summary | null | "missing">(null);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<CheckKind | "">("");
  const [price, setPrice] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sent, setSent] = useState<CheckKind | "">("");
  useEffect(() => { setSm(null); setSent(""); if (!demo.on) checksApi.summary(p.id).then(setSm); }, [p.id, demo.on]);
  // Pas de retour sur son propre commerce
  const mine = !!s.me && (m.ownerId === s.me.id || myMerchants(s).some((x) => x.id === m.id));
  if (mine || sm === "missing") return null;
  const line = summaryLine(sm);
  const start = () => {
    if (!requireAccount("Connectez-vous pour dire aux autres clients s'il en reste en magasin.")) return;
    if (s.profile.blocked) { toast("Votre compte a été bloqué par la modération : vous ne pouvez plus envoyer de retour", "warn"); return; }
    setKind(""); setPrice(""); setErr(""); setOpen(true);
  };
  const send = async () => {
    if (!kind) return;
    const seen = kind === "price" ? Number(price.replace(/\D/g, "")) || null : null;
    if (kind === "price" && seen && seen === p.price) { setErr("C'est le prix affiché sur ARRIVAGE. Indiquez le prix vu en magasin, ou laissez vide."); return; }
    if (demo.on) { toast("Mode démonstration : le retour n'est pas envoyé au commerçant.", "info"); setSent(kind); setOpen(false); return; }
    if (!sb) { setErr("Connexion au serveur impossible."); return; }
    setBusy(true);
    const { error } = await sb.from("product_checks").upsert({ product_id: p.id, kind, seen_price: seen }, { onConflict: "user_id,product_id,day" });
    setBusy(false);
    if (error) {
      setErr(isMissing(error) ? MISSING : /propre commerce/i.test(error.message) ? "Vous ne pouvez pas donner de retour sur votre propre commerce." : /indisponible/i.test(error.message) ? "Ce produit n'est plus en ligne." : /row-level security|violates/i.test(error.message) ? "Vous avez envoyé beaucoup de retours aujourd'hui. Réessayez demain." : "Envoi impossible. Vérifiez votre connexion et réessayez.");
      return;
    }
    setSent(kind); setOpen(false);
    toast(`Merci ! ${m.name} est prévenu.`);
    checksApi.summary(p.id).then(setSm);
    // Petit encouragement : le nombre de retours du mois
    if (s.me && isTestSite()) checksApi.mine(s.me.id).then((r) => { if (r && r.n > 1) setTimeout(() => toast(`C'est votre ${r.n}e retour ce mois-ci. Bravo !`), 1800); });
  };
  return (
    <div className="scheck">
      <div className="scheck-txt">
        <strong><Store size={15} /> Toujours dispo ?</strong>
        {sent ? <span className="scheck-line is-ok"><Check size={13} /> Merci pour votre retour, il a été envoyé au commerçant.</span>
          : line ? <span className={cx("scheck-line", `is-${line.tone}`)}>{line.tone === "ok" ? <PackageCheck size={13} /> : <Info size={13} />} {line.text}</span>
          : <span className="muted small">Passé en magasin ? Dites aux autres clients s'il en reste.</span>}
      </div>
      <Btn size="sm" variant="outline" onClick={start}>{sent ? "Modifier" : "Je suis passé"}</Btn>
      <Modal open={open} onClose={() => setOpen(false)} title="Vous êtes passé en magasin ?">
        <p className="muted" style={{ marginTop: 0 }}>Votre retour prévient <b>{m.name}</b> et aide les autres clients. Votre nom n'est jamais affiché.</p>
        <div className="scheck-opts" role="radiogroup" aria-label="Ce que vous avez vu">
          {OPTIONS.map((o) => (
            <button key={o.k} role="radio" aria-checked={kind === o.k} className={cx("scheck-opt", kind === o.k && "is-on", `is-${o.k}`)} onClick={() => { setKind(o.k); setErr(""); }}>
              <o.icon size={20} /><span><b>{o.l}</b><small>{o.sub}</small></span>
            </button>
          ))}
        </div>
        {kind === "price" && (
          <Field label="Prix vu en magasin (facultatif)" hint={p.price ? `Prix affiché sur ARRIVAGE : ${fmtXPF(p.price)}` : undefined} htmlFor="sc-price">
            <input id="sc-price" inputMode="numeric" autoFocus value={price} onChange={(e) => { setPrice(e.target.value.replace(/\D/g, "").slice(0, 9)); setErr(""); }} placeholder="F CFP" />
          </Field>
        )}
        {err && <p className="scheck-err" role="alert">{err}</p>}
        <p className="micro">Un seul retour par produit et par jour : en renvoyer un remplace le précédent.</p>
        <div className="row-end">
          <Btn variant="ghost" onClick={() => setOpen(false)}>Annuler</Btn>
          <Btn icon={Check} disabled={!kind || busy} onClick={send}>{busy ? "Envoi…" : "Envoyer"}</Btn>
        </div>
      </Modal>
    </div>
  );
}

// ---------- Espace Pro ----------
let cache: { mid: string; at: number; v: Check[] } | null = null;
export function useMerchantChecks(mid: string): Check[] {
  const demo = useDemo();
  const { s } = useStore();
  const pids = s.products.filter((p) => p.merchantId === mid).map((p) => p.id);
  const pidsRef = React.useRef(pids); pidsRef.current = pids;
  const pkey = pids.length;
  const [v, setV] = useState<Check[]>(cache?.mid === mid ? cache.v : []);
  useEffect(() => {
    if (demo.on) { setV([]); return; }
    let live = true;
    const load = (force = false) => {
      if (!force && cache && cache.mid === mid && Date.now() - cache.at < 30000) { setV(cache.v); return; }
      checksApi.forMerchant(mid, pidsRef.current).then((r) => { cache = { mid, at: Date.now(), v: r }; if (live) setV(r); });
    };
    load();
    const f = () => load(true);
    window.addEventListener(EV, f);
    const t = setInterval(() => load(true), 60000);
    return () => { live = false; window.removeEventListener(EV, f); clearInterval(t); };
  }, [mid, demo.on, pkey]);
  return v;
}

export interface ProductChecks { out: number; in: number; price: number; prices: number[]; last: string }
// Retours encore valables pour un produit : à traiter et plus récents que la dernière mise à jour du commerçant
export function checksFor(list: Check[], p: Product): ProductChecks | null {
  const upd = +new Date(p.updatedAt);
  const c = list.filter((x) => x.product_id === p.id && x.status === "open" && +new Date(x.created_at) > upd);
  if (!c.length) return null;
  const r: ProductChecks = { out: 0, in: 0, price: 0, prices: [], last: c[0].created_at };
  for (const x of c) { r[x.kind]++; if (x.kind === "price" && x.seen_price) r.prices.push(x.seen_price); }
  return r;
}
// Un retour demande un geste quand il contredit l'annonce (épuisé alors qu'annoncé en stock, et inversement) ou signale un prix
export const needsAction = (c: ProductChecks | null, p: Product) => !!c && ((c.out > 0 && p.status !== "out") || (c.in > 0 && (p.status === "out" || isSoon(p))) || c.price > 0);

const mostCommon = (a: number[]) => { const n: Record<number, number> = {}; a.forEach((x) => (n[x] = (n[x] || 0) + 1)); return a.length ? Number(Object.entries(n).sort((x, y) => y[1] - x[1])[0][0]) : 0; };
const pers = (n: number) => (n > 1 ? `${n} clients` : "Un client");

// Bandeau sous une publication de « Mes publications » : ce que disent les clients, et la correction en un geste
export function PostChecks({ p, c, stockOnly, onUpdate }: { p: Product; c: ProductChecks; stockOnly: boolean; onUpdate: (fn: (x: Product) => void, msg: string) => void }) {
  const { go } = useNav();
  const lines: React.ReactNode[] = [];
  // Chaque message pose une question et propose ses deux réponses, sur place
  if (c.out > 0 && p.status !== "out") lines.push(
    <div key="out" className="pchk-line is-warn">
      <PackageX size={15} /><span><b>{pers(c.out)}</b> {c.out > 1 ? "ne l'ont" : "ne l'a"} pas trouvé en magasin. Est-il épuisé ?</span>
      <div className="pchk-btns">
        <Btn size="sm" onClick={() => { onUpdate((x) => { x.status = "out"; }, "Passé en rupture de stock"); checksApi.done(p.id, ["out", "in"]); }}>Oui, épuisé</Btn>
        <Btn size="sm" variant="outline" onClick={() => { onUpdate(() => {}, "Annonce confirmée : toujours en stock"); checksApi.done(p.id, ["out", "in"]); }}>Non, il en reste</Btn>
      </div>
    </div>);
  if (c.in > 0 && (p.status === "out" || isSoon(p))) lines.push(
    <div key="in" className="pchk-line is-ok">
      <PackageCheck size={15} /><span><b>{pers(c.in)}</b> {c.in > 1 ? "l'ont" : "l'a"} vu en rayon, mais votre annonce dit « {p.status === "out" ? "Épuisé" : "Bientôt disponible"} ». Est-il en stock ?</span>
      <div className="pchk-btns">
        <Btn size="sm" onClick={() => { onUpdate((x) => { x.status = isSoon(x) || x.status === "soon" ? "today" : "restock"; x.arrivedAt = new Date().toISOString(); }, "Marqué en stock"); checksApi.done(p.id, ["out", "in"]); }}>Oui, en stock</Btn>
        <Btn size="sm" variant="outline" onClick={() => checksApi.done(p.id, ["in"])}>Non, rien à changer</Btn>
      </div>
    </div>);
  if (c.in > 0 && p.status !== "out" && !isSoon(p) && !(c.out > 0)) lines.push(
    <div key="conf" className="pchk-line is-ok"><PackageCheck size={15} /><span>Vu en rayon par <b>{c.in > 1 ? `${c.in} clients` : "un client"}</b> {fmtRel(c.last)} : votre annonce est à jour.</span></div>);
  if (c.price > 0) {
    const seen = mostCommon(c.prices);
    lines.push(
      <div key="price" className="pchk-line is-warn">
        <Tag size={15} /><span>{seen
          ? <><b>{pers(c.price)}</b> {c.price > 1 ? "l'ont vu" : "l'a vu"} à <b>{fmtXPF(seen)}</b> en magasin, votre annonce dit {fmtXPF(p.price)}. Lequel est le bon ?</>
          : <><b>{pers(c.price)}</b> {c.price > 1 ? "trouvent" : "trouve"} que le prix en magasin n'est pas {fmtXPF(p.price)}. Le prix est-il à corriger ?</>}</span>
        <div className="pchk-btns">
          {!stockOnly && (seen ? <Btn size="sm" onClick={() => { onUpdate((x) => { x.price = seen; }, `Prix corrigé : ${fmtXPF(seen)}`); checksApi.done(p.id, ["price"]); }}>Passer à {fmtXPF(seen)}</Btn>
            : <Btn size="sm" icon={Pencil} onClick={() => go("publish", { id: p.id })}>Oui, corriger</Btn>)}
          <Btn size="sm" variant="outline" onClick={() => checksApi.done(p.id, ["price"])}>{seen ? `Garder ${fmtXPF(p.price)}` : "Non, il est bon"}</Btn>
        </div>
      </div>);
  }
  if (!lines.length) return null;
  return <div className="pchk">{lines}</div>;
}

// ---------- Admin ----------
const KIND_L: Record<CheckKind, string> = { in: "Il en reste", out: "Il n'y en a plus", price: "Prix faux" };
export function AdminChecksPage() {
  const { s, toast } = useStore();
  const { go } = useNav();
  const [rows, setRows] = useState<Check[] | null | undefined>(undefined);
  const [tab, setTab] = useState("open");
  const [del, setDel] = useState<Check | null>(null);
  const load = () => checksApi.all().then(setRows);
  useEffect(() => { load(); }, []);
  const who = (id?: string) => { const u = s.users.find((x) => x.id === id); return u ? u.label || u.email : "Compte supprimé"; };
  const remove = async (c: Check) => {
    if (!sb) return;
    const { error } = await sb.from("product_checks").delete().eq("id", c.id);
    if (error) { toast("Suppression impossible", "warn"); return; }
    toast("Retour supprimé", "info"); load();
  };
  const list = (rows || []).filter((c) => tab === "all" || (tab === "open" ? c.status === "open" : c.kind === tab));
  const week = (rows || []).filter((c) => Date.now() - +new Date(c.created_at) < 7 * 864e5);
  return (
    <div className="page">
      <div className="page-head">
        <div><h1 className="page-title">Retours magasin</h1><p className="muted">Ce que les clients ont constaté en magasin (« Toujours dispo ? » sur la fiche produit). Le commerçant les voit sans le nom des clients.</p></div>
      </div>
      {rows === null ? <Empty icon={Store} title="Fonction pas encore activée" body="Lancez le script supabase/retours-magasin.sql dans Supabase > SQL Editor." /> : rows === undefined ? <p className="muted">Chargement…</p> : <>
        <div className="stats stats-4">
          <Stat icon={Store} label="Retours (7 jours)" value={String(week.length)} />
          <Stat icon={PackageCheck} label="Il en reste" value={String(week.filter((c) => c.kind === "in").length)} sub="7 derniers jours" />
          <Stat icon={PackageX} label="Il n'y en a plus" value={String(week.filter((c) => c.kind === "out").length)} sub="7 derniers jours" />
          <Stat icon={Tag} label="Prix faux" value={String(week.filter((c) => c.kind === "price").length)} sub="7 derniers jours" tone="accent" />
        </div>
        <div style={{ marginBottom: 14 }}><Segmented value={tab} onChange={setTab} options={[{ v: "open", l: "À traiter par le commerçant" }, { v: "all", l: "Tous" }, { v: "out", l: "Plus dispo" }, { v: "price", l: "Prix faux" }]} /></div>
        {!list.length ? <Empty icon={Store} title="Aucun retour ici" /> : (
          <div className="alerts">{list.map((c) => {
            const p = s.products.find((x) => x.id === c.product_id);
            const m = s.merchants.find((x) => x.id === c.merchant_id);
            const Ico = c.kind === "in" ? PackageCheck : c.kind === "out" ? PackageX : Tag;
            return (
              <div key={c.id} className={cx("alert-row", c.status === "done" && "is-off")}>
                <span className="alert-ico"><Ico size={18} /></span>
                <div className="alert-main">
                  <strong>{KIND_L[c.kind]}{c.kind === "price" && c.seen_price ? ` : ${fmtXPF(c.seen_price)}` : ""}</strong>
                  <div className="alert-crit">
                    <span>{p ? p.name : "Produit supprimé"}{p && c.kind === "price" ? ` (annonce ${fmtXPF(p.price)})` : ""}</span>
                    {m && <button className="scheck-link" onClick={() => go("merchant", { id: m.id })}>{m.name}</button>}
                  </div>
                  <div className="alert-status muted">{who(c.user_id)} · {fmtRel(c.created_at)}{c.status === "done" ? ` · traité${c.handled_at ? " " + fmtRel(c.handled_at) : ""}` : ""}</div>
                </div>
                <div className="alert-actions"><IconBtn icon={Trash2} label="Supprimer" onClick={() => setDel(c)} /></div>
              </div>
            );
          })}</div>
        )}
      </>}
      <Confirm open={!!del} title="Supprimer ce retour ?" body="Il ne sera plus compté sur la fiche produit ni chez le commerçant." confirmLabel="Supprimer" danger onConfirm={() => del && remove(del)} onClose={() => setDel(null)} />
    </div>
  );
}
