// Design « Le quai » (site de test) : tableau des arrivées façon gare maritime en tête de l'accueil.
// Affiché seulement quand la page porte la classe « quai » (posée par app.tsx sur le site de test).
import React, { useMemo } from "react";
import { Product, fmtXPF, isSoon } from "./data";
import { useStore } from "./store";
import { useNav } from "./nav";
import { inStock } from "./finder";
import { useCatalog } from "./consumer";

export const isQuai = () => typeof document !== "undefined" && document.documentElement.classList.contains("quai");

const DAYS = ["DIM", "LUN", "MAR", "MER", "JEU", "VEN", "SAM"];
const pad = (n: number) => String(n).padStart(2, "0");
const strip = (x: string) => x.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();

// Lettres du tableau : chaque case bascule une fois à l'ouverture, de gauche à droite
function Flaps({ text, max, delay = 0 }: { text: string; max: number; delay?: number }) {
  const t = strip(text);
  const shown = t.length > max ? t.slice(0, max - 1) + "." : t;
  return (
    <span className="flaps" aria-label={text}>
      {shown.split("").map((ch, i) => <span key={i} className="flap" aria-hidden style={{ "--d": `${delay + i * 28}ms` } as any}>{ch === " " ? " " : ch}</span>)}
    </span>
  );
}

function when(p: Product, at: number): string {
  if (isSoon(p)) {
    const d = Math.max(1, Math.ceil((+new Date(p.arrivedAt) - Date.now()) / 864e5));
    return "J-" + d;
  }
  const d = new Date(at), now = new Date();
  if (d.toDateString() === now.toDateString()) return pad(d.getHours()) + "H" + pad(d.getMinutes());
  return DAYS[d.getDay()] + " " + pad(d.getDate());
}
const STATE: Record<string, [string, string]> = {
  soon: ["En mer", "is-sea"], today: ["À quai", "is-dock"], new: ["Arrivé", "is-dock"], restock: ["De retour", "is-back"], limited: ["Derniers", "is-few"],
};

export function ArrivalsBoard() {
  const { s } = useStore();
  const { go } = useNav();
  const cat = useCatalog();
  const fresh = (p: Product) => Math.max(+new Date(p.publishedAt), Math.min(+new Date(p.arrivedAt) || 0, Date.now()));
  const rows = useMemo(() => {
    const docked = cat.filter((p) => inStock(p) && !p.deal).sort((a, b) => fresh(b) - fresh(a)).slice(0, 6);
    const sea = cat.filter((p) => isSoon(p)).sort((a, b) => +new Date(a.arrivedAt) - +new Date(b.arrivedAt)).slice(0, 2);
    return [...docked, ...sea];
  }, [cat]);
  if (rows.length === 0) return null;
  return (
    <section className="board" aria-label="Derniers arrivages">
      <div className="board-head">
        <span className="board-title">Arrivées</span>
        <span className="board-live"><i /> En direct des commerces</span>
      </div>
      <div className="board-cols" aria-hidden><span>Heure</span><span>Produit</span><span className="board-shop">Commerce</span><span>Prix</span><span>Statut</span></div>
      <ol className="board-rows">
        {rows.map((p, r) => {
          const m = s.merchants.find((x) => x.id === p.merchantId);
          const st = isSoon(p) ? "soon" : p.status;
          const [label, cls] = STATE[st] || ["Arrivé", "is-dock"];
          const base = r * 70;
          return (
            <li key={p.id}>
              <button onClick={() => go("product", { id: p.id })} aria-label={`${p.name}, ${m?.name || ""}, ${p.price ? fmtXPF(p.price) : "prix en magasin"}, ${label}`}>
                <span className="board-when"><Flaps text={when(p, fresh(p))} max={6} delay={base} /></span>
                <span className="board-name"><Flaps text={p.name} max={24} delay={base + 60} /><small>{m?.name} · {m?.commune}</small></span>
                <span className="board-shop"><Flaps text={m?.commune || ""} max={10} delay={base + 120} /></span>
                <span className="board-price"><Flaps text={p.price ? fmtXPF(p.price) : "En magasin"} max={10} delay={base + 160} /></span>
                <span className={"board-state " + cls}>{label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
