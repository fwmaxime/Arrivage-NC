// Design « Fil » (site de test) : navigation façon appli sociale.
// En tête de l'accueil, une rangée de « stories » : un rond par commerce qui a reçu des arrivages.
// Un toucher ouvre ses derniers arrivages en plein écran, l'un après l'autre (toucher à droite = suivant, à gauche = précédent).
// Actif seulement quand la page porte la classe « fil » (posée par app.tsx sur le site de test).
import React, { useEffect, useMemo, useRef, useState } from "react";
import { X, ChevronRight, MapPin } from "lucide-react";
import { Product, Merchant, isSoon, statusText } from "./data";
import { useStore } from "./store";
import { useNav } from "./nav";
import { inStock } from "./finder";
import { useCatalog, PriceTag } from "./consumer";
import { ProductVisual, MerchantLogo, cx } from "./ui";

export const isFil = () => typeof document !== "undefined" && document.documentElement.classList.contains("fil");

const SEEN_KEY = "arrivage-stories-vues";
const fresh = (p: Product) => Math.max(+new Date(p.publishedAt), Math.min(+new Date(p.arrivedAt) || 0, Date.now()));
function loadSeen(): Record<string, number> { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || "{}") || {}; } catch { return {}; } }
function saveSeen(x: Record<string, number>) { try { localStorage.setItem(SEEN_KEY, JSON.stringify(x)); } catch {} }

type Story = { m: Merchant; items: Product[]; last: number };

export function ShopStories() {
  const { s } = useStore();
  const cat = useCatalog();
  const commune = s.profile.commune;
  const [seen, setSeen] = useState(loadSeen);
  const [open, setOpen] = useState<number | null>(null);
  const stories = useMemo<Story[]>(() => {
    const by = new Map<string, Product[]>();
    for (const p of cat) if (inStock(p) || isSoon(p)) by.set(p.merchantId, [...(by.get(p.merchantId) || []), p]);
    const list: Story[] = [];
    for (const [id, items] of by) {
      const m = s.merchants.find((x) => x.id === id);
      if (!m) continue;
      const sorted = [...items].sort((a, b) => fresh(b) - fresh(a)).slice(0, 6);
      list.push({ m, items: sorted, last: fresh(sorted[0]) });
    }
    return list.sort((a, b) => Number(b.m.commune === commune) - Number(a.m.commune === commune) || b.last - a.last).slice(0, 14);
  }, [cat, s.merchants, commune]);
  if (!stories.length) return null;
  // Les commerces déjà vus passent après les nouveautés
  const order = [...stories].sort((a, b) => Number((seen[a.m.id] || 0) >= a.last) - Number((seen[b.m.id] || 0) >= b.last));
  const markSeen = (st: Story) => { const next = { ...seen, [st.m.id]: st.last }; setSeen(next); saveSeen(next); };
  return (
    <>
      <div className="stories" role="list" aria-label="Arrivages par commerce">
        {order.map((st, i) => {
          const isNew = (seen[st.m.id] || 0) < st.last;
          return (
            <button key={st.m.id} role="listitem" className={cx("story", isNew && "is-new")} onClick={() => setOpen(i)} aria-label={`${st.m.name} : ${st.items.length} arrivage${st.items.length > 1 ? "s" : ""}`}>
              <span className="story-ring"><MerchantLogo m={st.m} size={58} /></span>
              <span className="story-name">{st.m.name}</span>
            </button>
          );
        })}
      </div>
      {open != null && <StoryViewer stories={order} start={open} onSeen={markSeen} onClose={() => setOpen(null)} />}
    </>
  );
}

const DURATION = 5000;

function StoryViewer({ stories, start, onSeen, onClose }: { stories: Story[]; start: number; onSeen: (s: Story) => void; onClose: () => void }) {
  const { go } = useNav();
  const [si, setSi] = useState(start);
  const [ii, setIi] = useState(0);
  const [paused, setPaused] = useState(false);
  const st = stories[si];
  const p = st.items[ii];
  const t0 = useRef(Date.now());
  const closeBtn = useRef<HTMLButtonElement>(null);
  const next = () => {
    if (ii < st.items.length - 1) setIi(ii + 1);
    else { onSeen(st); if (si < stories.length - 1) { setSi(si + 1); setIi(0); } else onClose(); }
  };
  const prev = () => { if (ii > 0) setIi(ii - 1); else if (si > 0) { setSi(si - 1); setIi(0); } };
  useEffect(() => { t0.current = Date.now(); }, [si, ii]);
  useEffect(() => {
    if (paused) return;
    const t = setTimeout(next, DURATION);
    return () => clearTimeout(t);
  }, [si, ii, paused]);
  useEffect(() => {
    closeBtn.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); else if (e.key === "ArrowRight") next(); else if (e.key === "ArrowLeft") prev(); };
    document.addEventListener("keydown", k);
    const ov = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = ov; };
  });
  const open = () => { onSeen(st); onClose(); go("product", { id: p.id }); };
  return (
    <div className="sv" role="dialog" aria-modal="true" aria-label={`Arrivages de ${st.m.name}`}>
      <div className="sv-frame" onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)}>
        <div className="sv-bars">{st.items.map((x, i) => <span key={x.id} className={cx(i < ii && "is-done", i === ii && "is-on", paused && "is-paused")}><i key={si + "-" + ii} style={{ animationDuration: DURATION + "ms" }} /></span>)}</div>
        <div className="sv-head">
          <MerchantLogo m={st.m} size={36} />
          <div><strong>{st.m.name}</strong><small><MapPin size={11} /> {st.m.commune}</small></div>
          <button ref={closeBtn} className="sv-close" onClick={onClose} aria-label="Fermer"><X size={22} /></button>
        </div>
        <div className="sv-media" key={p.id}><ProductVisual p={p} /></div>
        <div className="sv-info">
          <span className="sv-status">{statusText(isSoon(p) ? "soon" : p.status, p.arrivedAt)}</span>
          <h2>{p.name}</h2>
          <PriceTag p={p} big />
          <button className="sv-cta" onClick={open}>Voir le produit <ChevronRight size={18} /></button>
        </div>
        <button className="sv-tap sv-prev" onClick={prev} aria-label="Précédent" />
        <button className="sv-tap sv-next" onClick={next} aria-label="Suivant" />
      </div>
    </div>
  );
}
