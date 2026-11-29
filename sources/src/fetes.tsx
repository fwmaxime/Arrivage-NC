// Thèmes de fêtes (29/11/2026) : couleurs et petite décoration du site et de l'appli selon la période.
// Chaque thème s'active tout seul à ses dates, s'il est activé par un admin (Admin > Thèmes de fêtes).
// Les dates (Pâques, fête des mères, Nouvel An chinois…) sont recalculées chaque année.
// Un visiteur qui a choisi lui-même un autre thème (bouton Thème) garde le sien.
import React, { useEffect, useState } from "react";
import { PartyPopper, Eye, X, CalendarDays } from "lucide-react";
import { useStore } from "./store";
import { Btn, cx } from "./ui";

export type FeteId = "noel" | "nouvelan" | "chinois" | "valentin" | "rentree" | "paques" | "meres" | "peres" | "bourail" | "halloween";
export interface Fete { id: FeteId; name: string; desc: string; brand: string; accent: string; paper: string; dot: string; tile: (c: string) => string; when: (y: number) => [Date, Date]; label?: (y: number) => string }

// ---------- Dates ----------
const D = (y: number, m: number, d: number) => new Date(y, m - 1, d);
const add = (x: Date, n: number) => new Date(x.getFullYear(), x.getMonth(), x.getDate() + n);
/** Dimanche de Pâques (calendrier grégorien) */
export function easter(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return D(y, month, day);
}
/** Fête des mères (règle française, suivie en Nouvelle-Calédonie) : dernier dimanche de mai, ou premier dimanche de juin si c'est la Pentecôte */
export function mothersDay(y: number) {
  let x = D(y, 5, 31); while (x.getDay() !== 0) x = add(x, -1);
  const pentecote = add(easter(y), 49);
  return x.getTime() === pentecote.getTime() ? add(x, 7) : x;
}
/** Fête des pères : troisième dimanche de juin */
export function fathersDay(y: number) { let x = D(y, 6, 1); while (x.getDay() !== 0) x = add(x, 1); return add(x, 14); }
/** Nouvel An chinois et vietnamien (Têt) : premier jour du calendrier lunaire chinois, lu dans le calendrier du navigateur */
export function lunarNewYear(y: number): Date | null {
  try {
    const f = new Intl.DateTimeFormat("en-u-ca-chinese", { month: "numeric", day: "numeric" });
    for (let x = D(y, 1, 20); x <= D(y, 2, 21); x = add(x, 1)) {
      const p = f.formatToParts(x); const mo = p.find((q) => q.type === "month")?.value, da = p.find((q) => q.type === "day")?.value;
      if (mo === "1" && da === "1") return x;
    }
  } catch {}
  return null;
}
const ANIMALS = ["Rat", "Buffle", "Tigre", "Lapin", "Dragon", "Serpent", "Cheval", "Chèvre", "Singe", "Coq", "Chien", "Cochon"];
export const lunarAnimal = (y: number) => ANIMALS[(((y - 2020) % 12) + 12) % 12];

// ---------- Motifs (tuiles SVG très légères) ----------
let OP = 0.16;
const svg = (w: number, h: number, body: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'><g opacity='${OP}'>${body}</g></svg>`)}")`;
/** Tuile du motif : discrète sur le site, plus marquée dans les vignettes de l'admin */
export const tileOf = (f: { tile: (c: string) => string; accent: string }, op = 0.16) => { OP = op; const t = f.tile(f.accent); OP = 0.16; return t; };
const star = (x: number, y: number, r: number, c: string) => { const p = []; for (let i = 0; i < 10; i++) { const a = (Math.PI / 5) * i - Math.PI / 2, rr = i % 2 ? r * 0.42 : r; p.push(`${(x + rr * Math.cos(a)).toFixed(1)},${(y + rr * Math.sin(a)).toFixed(1)}`); } return `<polygon points='${p.join(" ")}' fill='${c}'/>`; };
const flake = (x: number, y: number, r: number, c: string) => `<g stroke='${c}' stroke-width='1.6' stroke-linecap='round'>${[0, 60, 120].map((a) => `<line x1='${x - r}' y1='${y}' x2='${x + r}' y2='${y}' transform='rotate(${a} ${x} ${y})'/>`).join("")}</g>`;
const heart = (x: number, y: number, s: number, c: string) => `<path transform='translate(${x} ${y}) scale(${s})' d='M0 4C-2-1-9 0-9 5c0 5 9 9 9 11 0-2 9-6 9-11 0-5-7-6-9-1z' fill='${c}'/>`;
const TILES: Record<FeteId, (c: string) => string> = {
  noel: (c) => svg(120, 120, star(24, 26, 9, c) + flake(84, 40, 9, c) + flake(30, 92, 7, c) + star(92, 98, 6, c)),
  nouvelan: (c) => svg(110, 110, [[12, 18, 20], [62, 10, -30], [88, 44, 45], [30, 60, 70], [70, 82, -15], [18, 96, 30], [98, 98, 10]].map(([x, y, r], i) => i % 3 === 2 ? `<circle cx='${x}' cy='${y}' r='3' fill='${c}'/>` : `<rect x='${x}' y='${y}' width='8' height='3.5' rx='1' fill='${c}' transform='rotate(${r} ${x} ${y})'/>`).join("")),
  chinois: (c) => svg(120, 120, `<g fill='${c}'><rect x='18' y='20' width='22' height='28' rx='9'/><rect x='26' y='14' width='6' height='6'/><rect x='27' y='48' width='4' height='10'/></g><path d='M70 92c4-8 14-8 18 0 4-6 14-4 14 4H66c0-2 2-4 4-4z' fill='none' stroke='${c}' stroke-width='2'/>`),
  valentin: (c) => svg(110, 110, heart(28, 22, 1.1, c) + heart(80, 70, 0.8, c) + heart(30, 84, 0.6, c)),
  rentree: (c) => svg(80, 28, `<line x1='0' y1='27' x2='80' y2='27' stroke='${c}' stroke-width='1'/>`),
  paques: (c) => svg(120, 120, `<ellipse cx='28' cy='30' rx='9' ry='12' fill='${c}'/><ellipse cx='88' cy='86' rx='7' ry='9.5' fill='${c}'/><g fill='${c}'><circle cx='84' cy='28' r='3'/><circle cx='90' cy='24' r='3'/><circle cx='90' cy='32' r='3'/><circle cx='96' cy='28' r='3'/></g>`),
  meres: (c) => svg(110, 110, `<g fill='${c}'>${[[26, 26], [82, 78]].map(([x, y]) => [0, 72, 144, 216, 288].map((a) => `<circle cx='${x + 6 * Math.cos((a * Math.PI) / 180)}' cy='${y + 6 * Math.sin((a * Math.PI) / 180)}' r='4.5'/>`).join("")).join("")}</g>`),
  peres: (c) => svg(120, 120, `<path d='M40 30l-14-8v16zM40 30l14-8v16z' fill='${c}'/><circle cx='40' cy='30' r='3' fill='${c}'/><path d='M86 86l-10-6v12zM86 86l10-6v12z' fill='${c}'/>`),
  bourail: (c) => svg(120, 120, `<path d='M22 40a12 12 0 1 1 24 0' fill='none' stroke='${c}' stroke-width='4' stroke-linecap='round'/><path d='M76 96a9 9 0 1 1 18 0' fill='none' stroke='${c}' stroke-width='3' stroke-linecap='round'/>`),
  halloween: (c) => svg(130, 120, `<path transform='translate(30 30)' d='M0 0c4-6 8-6 10-2 2-3 4-3 6 0 2-4 6-4 10 2-4 0-6 2-8 5-2-2-4-2-6 0-2-3-6-5-12-5z' fill='${c}'/><circle cx='96' cy='84' r='9' fill='${c}'/><rect x='95' y='72' width='2.5' height='5' fill='${c}'/>`),
};

export const FETES: Fete[] = [
  { id: "noel", name: "Noël", desc: "Vert sapin et rouge, étoiles et flocons", brand: "#0F4D3A", accent: "#D42A3A", paper: "#FBF4E8", dot: "#E0B43C", tile: TILES.noel, when: (y) => [D(y, 12, 1), D(y, 12, 26)] },
  { id: "nouvelan", name: "Nouvel An", desc: "Bleu nuit et or, confettis", brand: "#14213D", accent: "#E0B43C", paper: "#F7F3EA", dot: "#E0B43C", tile: TILES.nouvelan, when: (y) => [D(y, 12, 27), D(y + 1, 1, 2)] },
  { id: "chinois", name: "Nouvel An chinois et vietnamien", desc: "Rouge laque et or, lanternes", brand: "#8B1A1A", accent: "#E8A82E", paper: "#FBF1E6", dot: "#E8A82E", tile: TILES.chinois, when: (y) => { const x = lunarNewYear(y) || D(y, 2, 1); return [add(x, -5), add(x, 5)]; }, label: (y) => { const a = lunarAnimal(y); return lunarNewYear(y) ? `année ${a === "Chèvre" ? "de la" : "du"} ${a}` : ""; } },
  { id: "valentin", name: "Saint-Valentin", desc: "Bordeaux et rose, petits cœurs", brand: "#6D1A36", accent: "#E85D8A", paper: "#FCF2F4", dot: "#E85D8A", tile: TILES.valentin, when: (y) => [D(y, 2, 7), D(y, 2, 14)] },
  { id: "rentree", name: "Rentrée scolaire", desc: "Bleu cahier et jaune crayon, lignes de cahier", brand: "#1F4E8C", accent: "#F2C230", paper: "#F6F8FC", dot: "#F2C230", tile: TILES.rentree, when: (y) => [D(y, 2, 1), D(y, 2, 22)] },
  { id: "paques", name: "Pâques", desc: "Vert tendre et jaune, œufs et fleurs", brand: "#3F6B3A", accent: "#F2B93B", paper: "#F7F7EC", dot: "#F2B93B", tile: TILES.paques, when: (y) => { const e = easter(y); return [add(e, -7), add(e, 1)]; } },
  { id: "meres", name: "Fête des mères", desc: "Prune et rose, fleurs", brand: "#5E1F54", accent: "#E86A92", paper: "#FBF3F6", dot: "#E86A92", tile: TILES.meres, when: (y) => { const x = mothersDay(y); return [add(x, -7), x]; } },
  { id: "peres", name: "Fête des pères", desc: "Bleu ardoise et cuivre, nœuds papillon", brand: "#2F4858", accent: "#C9773B", paper: "#F4F2EE", dot: "#C9773B", tile: TILES.peres, when: (y) => { const x = fathersDay(y); return [add(x, -7), x]; } },
  { id: "bourail", name: "Foire de Bourail", desc: "Vert prairie et cuir, fers à cheval", brand: "#3E5A2A", accent: "#B5652B", paper: "#F5F0E4", dot: "#B5652B", tile: TILES.bourail, when: (y) => [D(y, 8, 10), D(y, 8, 18)] },
  { id: "halloween", name: "Halloween", desc: "Violet nuit et orange citrouille, chauves-souris", brand: "#2E1A47", accent: "#F57C1F", paper: "#F6F1EA", dot: "#F57C1F", tile: TILES.halloween, when: (y) => [D(y, 10, 25), D(y, 10, 31)] },
];
export const feteById = (id?: string | null) => FETES.find((f) => f.id === id) || null;

/** Jour de Nouméa (AAAA-MM-JJ) comme date locale à minuit */
function todayNoumea(now = new Date()) {
  try { const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: "Pacific/Noumea" }).format(now).split("-").map(Number); return D(y, m, d); } catch { return D(now.getFullYear(), now.getMonth() + 1, now.getDate()); }
}
/** Prochaine (ou actuelle) période d'une fête */
export function nextWindow(f: Fete, now = new Date()): [Date, Date] {
  const t = todayNoumea(now);
  for (const y of [t.getFullYear() - 1, t.getFullYear(), t.getFullYear() + 1]) { const [a, b] = f.when(y); if (b >= t) return [a, b]; }
  return f.when(t.getFullYear() + 1);
}
export const isOn = (f: Fete, now = new Date()) => { const t = todayNoumea(now); const [a, b] = nextWindow(f, now); return a <= t && t <= b; };
/** Fête en cours parmi celles activées (la première de la liste gagne en cas de chevauchement) */
export function currentFete(enabled: Record<string, boolean> | undefined, now = new Date()): Fete | null {
  return FETES.find((f) => enabled?.[f.id] && isOn(f, now)) || null;
}

// ---------- Aperçu (seulement sur l'appareil de l'admin) ----------
const PREVIEW_KEY = "arrivage-fete-apercu";
const readPreview = () => { try { return sessionStorage.getItem(PREVIEW_KEY); } catch { return null; } };
let listeners: (() => void)[] = [];
export function setPreview(id: string | null) { try { id ? sessionStorage.setItem(PREVIEW_KEY, id) : sessionStorage.removeItem(PREVIEW_KEY); } catch {} listeners.forEach((l) => l()); }
function usePreview() {
  const [p, setP] = useState(readPreview);
  useEffect(() => { const l = () => setP(readPreview()); listeners.push(l); return () => { listeners = listeners.filter((x) => x !== l); }; }, []);
  return p;
}

/** Thème de fête à appliquer maintenant (aperçu de l'admin, sinon fête en cours activée) */
export function useFete(): { fete: Fete | null; preview: boolean } {
  const { s } = useStore();
  const p = usePreview();
  const pf = feteById(p);
  if (pf) return { fete: pf, preview: true };
  return { fete: currentFete((s.settings as any).fetes), preview: false };
}

/** Décoration de fond + attribut sur <html> */
export function useApplyFete(fete: Fete | null) {
  useEffect(() => {
    const root = document.documentElement;
    if (!fete) { root.removeAttribute("data-fete"); root.style.removeProperty("--fete-tile"); root.style.removeProperty("--fete-dot"); return; }
    root.setAttribute("data-fete", fete.id);
    root.style.setProperty("--fete-tile", tileOf(fete));
    root.style.setProperty("--fete-dot", fete.dot);
  }, [fete?.id]);
}

export function FetePreviewBar() {
  const { fete, preview } = useFete();
  if (!preview || !fete) return null;
  return <div className="fete-bar"><Eye size={15} /><span><b>Aperçu : {fete.name}.</b> Vous seul(e) le voyez, sur cet appareil.</span><button onClick={() => setPreview(null)}><X size={14} /> Arrêter</button></div>;
}

const fmt = (d: Date) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
const fmtY = (d: Date) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

// ---------- Page admin ----------
export function AdminFetesPage() {
  const { s, mutate, toast, log } = useStore();
  const enabled: Record<string, boolean> = (s.settings as any).fetes || {};
  const now = currentFete(enabled);
  const preview = usePreview();
  const toggle = (f: Fete) => {
    const on = !enabled[f.id];
    mutate((d) => { d.settings = { ...d.settings, fetes: { ...((d.settings as any).fetes || {}), [f.id]: on } } as any; log(d, `Thème de fête « ${f.name} » ${on ? "activé" : "désactivé"}`, "admin"); });
    toast(on ? `« ${f.name} » s'affichera automatiquement à ses dates` : `« ${f.name} » désactivé`, on ? "ok" : "info");
  };
  const all = (on: boolean) => { mutate((d) => { d.settings = { ...d.settings, fetes: Object.fromEntries(FETES.map((f) => [f.id, on])) } as any; log(d, on ? "Tous les thèmes de fêtes activés" : "Tous les thèmes de fêtes désactivés", "admin"); }); toast(on ? "Tous les thèmes de fêtes sont activés" : "Tous les thèmes de fêtes sont désactivés", "info"); };
  return (
    <div className="page">
      <div className="page-head">
        <div><h1 className="page-title">Thèmes de fêtes</h1><p className="muted">Le site et l'appli prennent les couleurs de la fête, avec une petite décoration, aux dates indiquées. Les dates sont recalculées chaque année. Un visiteur qui a choisi lui-même un autre thème garde le sien.</p></div>
        <div className="row" style={{ gap: 8 }}><Btn variant="outline" size="sm" onClick={() => all(true)}>Tout activer</Btn><Btn variant="ghost" size="sm" onClick={() => all(false)}>Tout désactiver</Btn></div>
      </div>
      <div className={cx("fete-now", now && "is-on")}><PartyPopper size={18} /><span>{now ? <>En ce moment : <b>{now.name}</b>, visible par tous les visiteurs.</> : "Aucun thème de fête n'est affiché en ce moment."}</span></div>
      <div className="fete-grid">
        {FETES.map((f) => {
          const [a, b] = nextWindow(f); const on = !!enabled[f.id]; const live = on && now?.id === f.id; const lab = f.label?.(b.getFullYear());
          return (
            <article key={f.id} className={cx("fete-card", on && "is-on")}>
              <div className="fete-swatch" style={{ background: f.paper, backgroundImage: tileOf(f, 0.7) }}>
                <span style={{ background: f.brand }} /><span style={{ background: f.accent }} /><span style={{ background: f.dot }} />
              </div>
              <div className="fete-body">
                <div className="row-between"><strong>{f.name}</strong>{live ? <span className="pill pill-sm pill-green"><i />Affiché</span> : on ? <span className="pill pill-sm pill-orange"><i />Activé</span> : <span className="pill pill-sm"><i />Désactivé</span>}</div>
                <span className="muted small">{f.desc}</span>
                <span className="small fete-dates"><CalendarDays size={14} /> {a.getFullYear() === b.getFullYear() ? `du ${fmt(a)} au ${fmtY(b)}` : `du ${fmtY(a)} au ${fmtY(b)}`}{lab ? ` · ${lab}` : ""}</span>
                <div className="row" style={{ gap: 8, marginTop: 6 }}>
                  <Btn size="sm" variant={on ? "ghost" : "primary"} onClick={() => toggle(f)}>{on ? "Désactiver" : "Activer"}</Btn>
                  <Btn size="sm" variant="outline" icon={Eye} onClick={() => setPreview(preview === f.id ? null : f.id)}>{preview === f.id ? "Arrêter l'aperçu" : "Aperçu"}</Btn>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      <p className="micro muted" style={{ marginTop: 12 }}>L'aperçu ne change le site que pour vous, sur cet appareil, jusqu'à ce que vous l'arrêtiez. Si deux fêtes se chevauchent, la première de la liste s'affiche.</p>
    </div>
  );
}
