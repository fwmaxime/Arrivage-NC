import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Radio, KeyRound, Copy, Check, Info, RefreshCw, Send, Building2, Package, TriangleAlert, FileSpreadsheet, Trash2, ExternalLink } from "lucide-react";
import { Product, Merchant, planById, fmtRel, fmtNum, ENSEIGNE_ON } from "./data";
import { useStore } from "./store";
import { useNav } from "./nav";
import { useMe } from "./merchant";
import { useDemo } from "./demo";
import { sb } from "./backend";
import { SUPABASE_URL, SUPABASE_KEY } from "./config";
import { Btn, Field, Modal, Stat, Confirm, cx } from "./ui";

// =====================================================================
// Stock en direct (forfait Enseigne) : le logiciel de stock de l'enseigne envoie chaque changement
// à la fonction Supabase stock_push (supabase/enseigne.sql). Le produit est retrouvé par son code article (Product.sku),
// le stock est rangé par magasin (Product.stockByStore) et les visiteurs le voient tout de suite (Realtime, store.tsx).
// =====================================================================

const LOW = 5; // même seuil que le serveur : 5 ou moins = « Stock limité »
const level = (q: number) => (q <= 0 ? { t: "Épuisé", c: "is-out" } : q <= LOW ? { t: `Plus que ${q}`, c: "is-low" } : { t: "En stock", c: "is-ok" });

export const isLive = (p: Product) => ENSEIGNE_ON && !!p.syncedAt && !!p.sku;

// Même règle que stock_apply (supabase/enseigne.sql), pour le mode démonstration
function applyLocal(x: Product, store: string, q: number) {
  const sbs = { ...(x.stockByStore || {}), [store]: q };
  const tot = Object.values(sbs).reduce((a, b) => a + Math.max(0, Number(b) || 0), 0);
  x.stockByStore = sbs; x.qty = tot;
  x.status = tot <= 0 ? "out" : tot <= LOW ? "limited" : ["out", "limited", "soon"].includes(x.status) ? "restock" : x.status;
  x.updatedAt = x.syncedAt = new Date().toISOString();
}

// Petite pastille « En direct » (cartes produit)
export function LiveDot({ label = "En direct" }: { label?: string }) {
  return <span className="live-chip" title="Stock mis à jour automatiquement par le magasin"><span className="live-pulse" aria-hidden="true" />{label}</span>;
}

// Encadré de la fiche produit : stock magasin par magasin, mis à jour en temps réel
export function LiveStockBox({ p, m }: { p: Product; m: Merchant }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 20000); return () => clearInterval(t); }, []);
  const stores = p.stockByStore && Object.keys(p.stockByStore).length ? Object.entries(p.stockByStore) : null;
  const order = (name: string) => { const i = m.stores.indexOf(name); return i < 0 ? 99 : i; };
  return (
    <div className="live-box" aria-live="polite">
      <div className="live-head">
        <LiveDot label="Stock en direct" />
        <span className="muted small">Mis à jour {fmtRel(p.syncedAt!)} par {m.name}</span>
      </div>
      {stores ? (
        <ul className="live-stores">
          {stores.sort((a, b) => order(a[0]) - order(b[0]) || a[0].localeCompare(b[0])).map(([name, q]) => {
            const l = level(Number(q) || 0);
            return <li key={name}><span className="live-store"><Building2 size={14} /> {name}</span><span className={cx("live-level", l.c)}>{l.t}</span></li>;
          })}
        </ul>
      ) : (
        <p className="live-one"><span className={cx("live-level", level(p.qty || 0).c)}>{level(p.qty || 0).t}</span></p>
      )}
    </div>
  );
}

// ---------- Espace Pro : page « Stock en direct » ----------
type KeyInfo = { active: boolean; hint?: string; createdAt?: string; lastUsedAt?: string | null };
type LogRow = { id: number; at: string; source: string; received: number; updated: number; unknown: number; unknown_codes: string[] };

const missingFn = (e: any) => /could not find the function|PGRST202|does not exist|42883|42P01/i.test(String(e?.message || "") + " " + String(e?.code || ""));
const errText = (e: any) => {
  const msg = String(e?.message || "");
  if (missingFn(e)) return "Le serveur n'est pas encore prêt pour le stock en direct (script supabase/enseigne.sql à lancer).";
  if (/Forfait Enseigne/i.test(msg)) return "Le forfait Enseigne doit d'abord être activé par l'équipe ARRIVAGE.";
  if (/propriétaire|Réservé/i.test(msg)) return "Seul le propriétaire du commerce peut gérer la clé.";
  return msg || "Une erreur est survenue. Réessayez.";
};

function CopyBtn({ text, label = "Copier" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return <Btn size="sm" variant="outline" icon={done ? Check : Copy} onClick={() => { navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1800); }, () => {}); }}>{done ? "Copié" : label}</Btn>;
}

export function LiveStockPage() {
  const { s, toast } = useStore();
  const { go } = useNav();
  const demo = useDemo();
  const me = useMe();
  const plan = planById(me.plan);
  const isOwner = s.me?.role === "admin" || me.ownerId === s.me?.id;
  const [info, setInfo] = useState<KeyInfo | null>(null);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [notReady, setNotReady] = useState(false);
  const [newKey, setNewKey] = useState("");
  const [confirmNew, setConfirmNew] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const [busy, setBusy] = useState(false);

  const mine = s.products.filter((p) => p.merchantId === me.id);
  const linked = mine.filter((p) => p.sku);
  const live = linked.filter((p) => p.syncedAt);
  const noCode = mine.filter((p) => !p.sku && p.state !== "hidden" && p.category !== "restauration");
  const lastSync = live.reduce<string | null>((a, p) => (!a || (p.syncedAt! > a) ? p.syncedAt! : a), null);

  const load = useCallback(async () => {
    if (!sb || demo.on) return;
    const [k, l] = await Promise.all([
      sb.rpc("stock_key_info", { mid: me.id }),
      sb.from("stock_sync_log").select("id,at,source,received,updated,unknown,unknown_codes").eq("merchant_id", me.id).order("at", { ascending: false }).limit(15),
    ]);
    if (k.error && missingFn(k.error)) { setNotReady(true); return; }
    setNotReady(false);
    if (!k.error) setInfo(k.data as KeyInfo);
    if (!l.error) setLogs((l.data || []) as LogRow[]);
  }, [me.id, demo.on]);
  useEffect(() => { load(); }, [load]);
  // Le journal se rafraîchit quand un produit change (le stock vient d'arriver)
  useEffect(() => { const t = setTimeout(load, 1200); return () => clearTimeout(t); }, [lastSync]);

  const createKey = async () => {
    setConfirmNew(false); setBusy(true);
    const r = await sb!.rpc("stock_key_new", { mid: me.id });
    setBusy(false);
    if (r.error) { toast(errText(r.error), "warn"); return; }
    setNewKey(String(r.data)); load();
  };
  const revoke = async () => {
    setConfirmOff(false); setBusy(true);
    const r = await sb!.rpc("stock_key_revoke", { mid: me.id });
    setBusy(false);
    if (r.error) { toast(errText(r.error), "warn"); return; }
    toast("Clé désactivée : le logiciel ne peut plus envoyer de stock"); load();
  };

  if (!plan.can.live) return (
    <div className="page live-page">
      <div className="page-head"><div><h1 className="page-title">Stock en direct</h1><p className="muted">Réservé au forfait Enseigne, pour les grandes surfaces.</p></div></div>
      <div className="panel lock-panel">
        <Building2 size={28} />
        <h3>Vos stocks à jour tout seuls sur ARRIVAGE</h3>
        <p className="muted">Avec le forfait Enseigne, votre logiciel de stock envoie chaque vente et chaque arrivage : vos clients voient en temps réel ce qui reste, magasin par magasin.</p>
        <Btn icon={Building2} onClick={() => go("plans")}>Découvrir le forfait Enseigne</Btn>
      </div>
    </div>
  );

  const endpoint = `${SUPABASE_URL}/rest/v1/rpc/stock_push`;
  const keyShown = newKey || "VOTRE_CLE_SECRETE";
  const exampleItems = [
    { code: linked[0]?.sku || "3700123456789", store: me.stores[0] || "Magasin", qty: 12, price: linked[0]?.price || 4990 },
    { code: linked[1]?.sku || linked[0]?.sku || "3700123456790", store: me.stores[1] || me.stores[0] || "Magasin", qty: 0 },
  ];
  const body = JSON.stringify({ api_key: keyShown, items: exampleItems }, null, 2);
  const curl = `curl -X POST "${endpoint}" \\\n  -H "apikey: ${SUPABASE_KEY}" \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify({ api_key: keyShown, items: exampleItems })}'`;
  const guide = [
    `ARRIVAGE — Stock en direct pour ${me.name}`,
    ``,
    `À chaque vente, arrivage ou changement de prix, votre logiciel envoie les lignes modifiées :`,
    `Adresse : POST ${endpoint}`,
    `En-têtes : apikey: ${SUPABASE_KEY}`,
    `           Content-Type: application/json`,
    `Corps (JSON) :`,
    body,
    ``,
    `- code  : code article ou code-barres, le même que sur la fiche du produit dans ARRIVAGE (obligatoire)`,
    `- store : nom du magasin, exactement comme dans ARRIVAGE : ${me.stores.join(", ")}`,
    `- qty   : quantité en stock dans ce magasin (0 = épuisé)`,
    `- price : prix de vente en F CFP (facultatif)`,
    ``,
    `Jusqu'à 2000 lignes par envoi. Seuls les produits publiés avec ce code sont mis à jour, les autres codes sont ignorés.`,
    `Réponse : {"ok": true, "received": 2, "updated": 2, "unknown": 0, "unknownCodes": []}`,
    `La clé secrète ne doit jamais être publiée ni envoyée par e-mail en clair.`,
  ].join("\n");

  return (
    <div className="page live-page">
      <div className="page-head">
        <div><h1 className="page-title"><Radio size={22} className="live-title-ico" /> Stock en direct</h1><p className="muted">Votre logiciel de stock envoie chaque vente et chaque arrivage : vos clients voient le stock en temps réel, magasin par magasin.</p></div>
        {!demo.on && <Btn variant="ghost" size="sm" icon={RefreshCw} onClick={load}>Actualiser</Btn>}
      </div>
      {demo.on && <div className="banner-info"><Info size={16} /> Mode démonstration : la clé n'est pas disponible avec les exemples fictifs, mais « Essayer maintenant » simule un envoi du logiciel.</div>}
      {notReady && <div className="banner-warn"><TriangleAlert size={16} /> Le serveur n'est pas encore prêt pour le stock en direct. L'équipe ARRIVAGE doit lancer le script supabase/enseigne.sql.</div>}

      <div className="stats live-stats">
        <Stat icon={KeyRound} label="Connexion" value={info?.active ? "Active" : "Pas de clé"} sub={info?.active ? (info.lastUsedAt ? `Dernier envoi ${fmtRel(info.lastUsedAt)}` : "En attente du premier envoi") : "Créez une clé ci-dessous"} />
        <Stat icon={Package} label="Produits reliés" value={fmtNum(linked.length)} sub={`${fmtNum(live.length)} déjà mis à jour par le logiciel`} />
        <Stat icon={Radio} label="Dernière mise à jour" value={lastSync ? fmtRel(lastSync) : "—"} sub={`${me.stores.length} magasin${me.stores.length > 1 ? "s" : ""} : ${me.stores.join(", ")}`} />
      </div>

      <div className="live-steps">
        <div className="panel">
          <h3><span className="live-n">1</span> Reliez vos produits</h3>
          <p className="muted">Chaque produit publié porte son <b>code article</b> (ou code-barres), le même que dans votre logiciel. Seuls ces produits sont mis à jour : vous choisissez ce que vous montrez.</p>
          {noCode.length > 0 && <p className="note"><Info size={14} /> {noCode.length} produit{noCode.length > 1 ? "s" : ""} sans code article.</p>}
          <div className="row">
            <Btn size="sm" variant="outline" icon={FileSpreadsheet} onClick={() => go("import")}>Importer avec les codes (Excel)</Btn>
            <Btn size="sm" variant="ghost" icon={Package} onClick={() => go("posts")}>Mes publications</Btn>
          </div>
        </div>
        <div className="panel">
          <h3><span className="live-n">2</span> Créez la clé secrète</h3>
          {info?.active ? <p className="muted">Clé active, se terminant par <b className="mono">…{info.hint}</b>, créée {fmtRel(info.createdAt!)}.</p> : <p className="muted">Votre logiciel s'identifie avec cette clé. Elle n'est affichée qu'une fois : transmettez-la à votre informaticien de façon sûre.</p>}
          <div className="row">
            <Btn size="sm" icon={KeyRound} disabled={!isOwner || busy || demo.on || notReady} onClick={() => (info?.active ? setConfirmNew(true) : createKey())}>{info?.active ? "Remplacer la clé" : "Créer la clé"}</Btn>
            {info?.active && <Btn size="sm" variant="ghost" icon={Trash2} disabled={!isOwner || busy} onClick={() => setConfirmOff(true)}>Désactiver</Btn>}
          </div>
          {!isOwner && <p className="micro">Seul le propriétaire du commerce peut créer ou remplacer la clé.</p>}
        </div>
        <div className="panel">
          <h3><span className="live-n">3</span> Branchez le logiciel</h3>
          <p className="muted">Votre informaticien programme l'envoi des changements vers ARRIVAGE. Le mode d'emploi ci-dessous contient tout ce qu'il lui faut.</p>
          <div className="row"><CopyBtn text={guide} label="Copier le mode d'emploi" /></div>
        </div>
      </div>

      <TestPanel me={me} linked={linked} disabled={!demo.on && notReady} demo={demo.on} onDone={load} />

      <div className="panel live-guide">
        <h3>Mode d'emploi pour votre informaticien</h3>
        <dl className="live-dl">
          <div><dt>Adresse</dt><dd><code>POST {endpoint}</code></dd></div>
          <div><dt>En-têtes</dt><dd><code>apikey: {SUPABASE_KEY}</code><br /><code>Content-Type: application/json</code></dd></div>
          <div><dt>Magasins</dt><dd>{me.stores.map((x) => <span key={x} className="tag">{x}</span>)}<span className="micro"> Le champ « store » doit reprendre ces noms (modifiables dans Ma fiche).</span></dd></div>
        </dl>
        <p className="small muted">Exemple de corps envoyé à chaque changement :</p>
        <pre className="live-code">{body}</pre>
        <p className="small muted">Le même envoi en ligne de commande, pour un premier essai :</p>
        <pre className="live-code">{curl}</pre>
        <ul className="small muted live-rules">
          <li>Envoyez seulement ce qui change, au moment où ça change : une vente, un arrivage, un nouveau prix.</li>
          <li>Jusqu'à 2000 lignes par envoi. Le prix est facultatif. Une quantité de 0 affiche « Épuisé », 5 ou moins « Plus que N ».</li>
          <li>Les codes inconnus sont ignorés et listés dans le journal ci-dessous : rien n'est publié sans votre accord.</li>
          <li>Si votre logiciel ne sait pas faire d'envois, il peut exporter un fichier toutes les 15 minutes : contactez-nous.</li>
        </ul>
      </div>

      <div className="panel">
        <h3>Produits reliés</h3>
        {linked.length === 0 ? <p className="muted">Aucun produit n'a encore de code article. Ajoutez-le dans le formulaire du produit ou dans votre fichier d'import (colonne « Code article »).</p> : (
          <div className="table-scroll">
            <table className="admin-table live-table">
              <thead><tr><th>Produit</th><th>Code article</th><th>Stock par magasin</th><th>Mis à jour</th></tr></thead>
              <tbody>{linked.slice(0, 100).map((p) => (
                <tr key={p.id}>
                  <td><button className="linklike" onClick={() => go("publish", { id: p.id })}>{p.name}</button>{p.state !== "published" && <span className="micro"> (non publié)</span>}</td>
                  <td className="mono">{p.sku}</td>
                  <td>{p.stockByStore && Object.keys(p.stockByStore).length ? Object.entries(p.stockByStore).map(([k, v]) => <span key={k} className={cx("live-pill", level(Number(v)).c)}>{k} : {fmtNum(Number(v))}</span>) : p.qty != null ? <span className="live-pill">{fmtNum(p.qty)}</span> : <span className="muted">—</span>}</td>
                  <td className="num">{p.syncedAt ? <><LiveDot label={fmtRel(p.syncedAt)} /></> : <span className="muted">Jamais</span>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
        {linked.length > 100 && <p className="micro">100 premiers produits affichés sur {fmtNum(linked.length)}.</p>}
      </div>

      <div className="panel">
        <h3>Journal des envois</h3>
        {logs.length === 0 ? <p className="muted">Aucun envoi pour l'instant.</p> : (
          <div className="table-scroll">
            <table className="admin-table">
              <thead><tr><th>Quand</th><th>Origine</th><th>Lignes reçues</th><th>Produits mis à jour</th><th>Codes inconnus</th></tr></thead>
              <tbody>{logs.map((l) => (
                <tr key={l.id}>
                  <td>{fmtRel(l.at)}</td>
                  <td>{l.source === "essai" ? "Essai depuis ARRIVAGE" : "Logiciel de stock"}</td>
                  <td className="num">{fmtNum(l.received)}</td>
                  <td className="num">{fmtNum(l.updated)}</td>
                  <td>{l.unknown ? <span title={(l.unknown_codes || []).join(", ")}>{fmtNum(l.unknown)}{l.unknown_codes?.length ? <span className="micro mono"> {l.unknown_codes.slice(0, 3).join(", ")}{l.unknown_codes.length > 3 ? "…" : ""}</span> : null}</span> : "0"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={!!newKey} onClose={() => setNewKey("")} title="Votre clé secrète">
        <p className="muted" style={{ marginTop: 0 }}>Copiez-la maintenant : elle ne sera plus jamais affichée. Si elle est perdue, remplacez-la.</p>
        <pre className="live-code live-key">{newKey}</pre>
        <div className="row-end"><CopyBtn text={newKey} label="Copier la clé" /><CopyBtn text={guide} label="Copier le mode d'emploi avec la clé" /><Btn onClick={() => setNewKey("")}>J'ai copié la clé</Btn></div>
      </Modal>
      <Confirm open={confirmNew} title="Remplacer la clé ?" body="L'ancienne clé cesse de fonctionner tout de suite. Votre informaticien devra installer la nouvelle." confirmLabel="Remplacer" onConfirm={createKey} onClose={() => setConfirmNew(false)} />
      <Confirm open={confirmOff} title="Désactiver la clé ?" body="Le logiciel ne pourra plus mettre à jour le stock. Les produits gardent leur dernier stock connu." confirmLabel="Désactiver" danger onConfirm={revoke} onClose={() => setConfirmOff(false)} />
    </div>
  );
}

// Essai : simule un envoi du logiciel de stock, pour vérifier (ou montrer en rendez-vous) la mise à jour en direct
function TestPanel({ me, linked, disabled, demo, onDone }: { me: Merchant; linked: Product[]; disabled: boolean; demo: boolean; onDone: () => void }) {
  const { toast, mutate } = useStore();
  const { setMode } = useNav();
  const [pid, setPid] = useState("");
  const [store, setStore] = useState(me.stores[0] || "");
  const [qty, setQty] = useState("3");
  const [busy, setBusy] = useState(false);
  const p = useMemo(() => linked.find((x) => x.id === pid) || linked[0], [linked, pid]);
  const send = async () => {
    if (!p) return;
    const q = Math.max(0, Math.round(Number(qty) || 0));
    if (demo) { // mode démonstration : même calcul que le serveur, appliqué sur l'appareil
      mutate((d) => { const x = d.products.find((y) => y.id === p.id); if (!x) return; applyLocal(x, store, q); });
      toast(`Stock envoyé : ${store} = ${q}. La fiche du produit est déjà à jour.`); return;
    }
    if (!sb) return;
    setBusy(true);
    const r = await sb.rpc("stock_push_test", { mid: me.id, items: [{ code: p.sku, store, qty: Math.max(0, Math.round(Number(qty) || 0)) }] });
    setBusy(false);
    if (r.error) { toast(errText(r.error), "warn"); return; }
    const d: any = r.data;
    toast(d?.updated ? `Stock envoyé : ${store} = ${qty}. Les clients le voient déjà.` : "Aucun produit trouvé pour ce code", d?.updated ? "ok" : "warn");
    onDone();
  };
  return (
    <div className="panel live-test">
      <h3><Send size={17} /> Essayer maintenant</h3>
      <p className="muted">Simulez un envoi de votre logiciel. Ouvrez la fiche du produit sur un autre téléphone : le stock change sous vos yeux, sans recharger.</p>
      {linked.length === 0 ? <p className="note"><Info size={14} /> Ajoutez d'abord un code article à un produit.</p> : (
        <div className="live-test-form">
          <Field label="Produit" htmlFor="lt-p"><select id="lt-p" value={p?.id || ""} onChange={(e) => setPid(e.target.value)}>{linked.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.sku})</option>)}</select></Field>
          <Field label="Magasin" htmlFor="lt-s"><select id="lt-s" value={store} onChange={(e) => setStore(e.target.value)}>{me.stores.map((x) => <option key={x}>{x}</option>)}</select></Field>
          <Field label="Quantité" htmlFor="lt-q"><input id="lt-q" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/[^\d]/g, ""))} /></Field>
          <div className="live-test-actions">
            <Btn icon={Send} disabled={disabled || busy || !p} onClick={send}>{busy ? "Envoi…" : "Envoyer"}</Btn>
            {p && <Btn variant="ghost" icon={ExternalLink} onClick={() => setMode("consumer", { name: "product", params: { id: p.id } })}>Voir la fiche</Btn>}
          </div>
        </div>
      )}
    </div>
  );
}
