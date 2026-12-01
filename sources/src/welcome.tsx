// Accueil plus personnel (01/12/2026) :
// - WelcomeSheet : premier lancement en 2 questions (commune, centres d'intérêt), une seule fois par appareil
// - ForYou : rangée « Nouveau depuis votre dernière visite », ou « Pour vous » (catégories choisies)
// - HomeSkeleton / SkeletonGrid : cartes « fantômes » pendant le premier chargement
import React, { useEffect, useMemo, useState } from "react";
import { MapPin, Sparkles, ChevronLeft, Check, Settings2 } from "lucide-react";
import { CATEGORIES, COMMUNES, Product, isSoon, pl } from "./data";
import { useStore } from "./store";
import { ProductCard, useCatalog } from "./consumer";
import { useHScroll, HArrows } from "./hscroll";
import { Btn, Chip, Modal, SectionHead, cx } from "./ui";
import { isTestSite } from "./standby";

// Nouveautés encore à l'essai : visibles seulement sur le site de test (/demo-x7q4/).
// Sur le site officiel (01/12/2026), seul le premier lancement en 2 questions est activé.
// Pour publier une nouveauté sur l'officiel, retirer sa condition « TRIAL ».
export const TRIAL = isTestSite();

// ---------- Dernière visite ----------
// Une visite se termine après 30 min sans ouvrir le site. On retient la fin de la visite précédente
// pour montrer ce qui est arrivé depuis (gardé sur l'appareil, rien n'est envoyé au serveur).
const VISIT_KEY = "arrivage-visites";
const GAP = 30 * 60e3;
function readVisit(): number | null {
  try {
    const now = Date.now();
    const v = JSON.parse(localStorage.getItem(VISIT_KEY) || "null") as { since: number | null; last: number } | null;
    const since = !v ? null : now - v.last > GAP ? v.last : v.since;
    localStorage.setItem(VISIT_KEY, JSON.stringify({ since, last: now }));
    return since;
  } catch { return null; }
}
const SINCE = readVisit();
// Tant que la page reste ouverte, la visite continue
if (typeof window !== "undefined") {
  const touch = () => { try { const v = JSON.parse(localStorage.getItem(VISIT_KEY) || "null"); if (v) localStorage.setItem(VISIT_KEY, JSON.stringify({ ...v, last: Date.now() })); } catch {} };
  setInterval(touch, 60e3);
  document.addEventListener("visibilitychange", touch);
}

// Un arrivage annoncé pour plus tard compte comme nouveau le jour où il arrive (comme sur l'accueil)
const freshAt = (p: Product) => Math.max(+new Date(p.publishedAt), Math.min(+new Date(p.arrivedAt) || 0, Date.now()));

// ---------- Premier lancement ----------
const WELCOME_KEY = "arrivage-bienvenue";
export const welcomeDone = () => { try { return !!localStorage.getItem(WELCOME_KEY); } catch { return true; } };
const markWelcome = () => { try { localStorage.setItem(WELCOME_KEY, new Date().toISOString()); } catch {} };

export function WelcomeSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { s, mutate, toast } = useStore();
  const [step, setStep] = useState(0);
  const [commune, setCommune] = useState<string | null>(null);
  const [cats, setCats] = useState<string[]>([]);
  useEffect(() => { if (open) { setStep(0); setCommune(s.profile.commune || null); setCats(s.profile.interests || []); } }, [open]);
  const active = CATEGORIES.filter((c) => s.categories.find((x) => x.id === c.id)?.active);
  const close = () => { markWelcome(); onClose(); };
  const finish = () => {
    mutate((d) => { d.profile.commune = commune || ""; d.profile.interests = cats; });
    markWelcome(); onClose();
    toast(cats.length || commune ? "C'est noté ! L'accueil est fait pour vous." : "C'est noté !");
  };
  return (
    <Modal open={open} onClose={close} title={step === 0 ? "Bienvenue sur ARRIVAGE" : "Ce qui vous intéresse"}>
      <div className="welcome">
        <div className="welcome-steps" aria-hidden><i className="is-on" /><i className={cx(step === 1 && "is-on")} /></div>
        {step === 0 ? (
          <>
            <p className="welcome-q"><MapPin size={17} /> Où êtes-vous ?</p>
            <p className="muted small">Les arrivages près de chez vous passeront en premier.</p>
            <div className="welcome-grid">
              {["", ...COMMUNES].map((c) => (
                <button key={c || "nc"} type="button" className={cx("welcome-opt", commune === c && "is-on", !c && "is-wide")} aria-pressed={commune === c} onClick={() => { setCommune(c); setTimeout(() => setStep(1), 220); }}>
                  {commune === c && <Check size={14} />}{c || "Toute la Calédonie"}
                </button>
              ))}
            </div>
            <div className="welcome-foot"><button type="button" className="link" onClick={close}>Plus tard</button></div>
          </>
        ) : (
          <>
            <p className="welcome-q"><Sparkles size={17} /> Touchez ce qui vous plaît</p>
            <p className="muted small">Autant que vous voulez. Vous pourrez changer plus tard.</p>
            <div className="chips-wrap welcome-cats">
              {active.map((c) => { const on = cats.includes(c.id); return <Chip key={c.id} icon={c.icon} active={on} onClick={() => setCats(on ? cats.filter((x) => x !== c.id) : [...cats, c.id])}>{c.label}</Chip>; })}
            </div>
            <div className="welcome-foot">
              <Btn variant="ghost" size="sm" icon={ChevronLeft} onClick={() => setStep(0)}>Retour</Btn>
              <Btn variant="accent" onClick={finish}>{cats.length ? `C'est parti (${cats.length})` : "C'est parti"}</Btn>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

// ---------- Rangée « Nouveau pour vous » ----------
function Rail({ children }: any) {
  const h = useHScroll<HTMLDivElement>();
  return <div className="rail-wrap"><div className="rail" ref={h.ref}>{children}</div><HArrows edge={h.edge} by={h.by} className="harrows-rail" /></div>;
}

export function ForYou({ onEdit }: { onEdit: () => void }) {
  if (!TRIAL) return null;
  return <ForYouRow onEdit={onEdit} />;
}
function ForYouRow({ onEdit }: { onEdit: () => void }) {
  const { s } = useStore();
  const cat = useCatalog();
  const { commune, interests } = s.profile;
  const view = useMemo(() => {
    const mc = new Map(s.merchants.map((m) => [m.id, m.commune]));
    const score = (p: Product) => (s.follows.includes(p.merchantId) ? 4 : 0) + (interests.includes(p.category) ? 2 : 0) + (commune && mc.get(p.merchantId) === commune ? 1 : 0);
    const sort = (a: Product, b: Product) => score(b) - score(a) || freshAt(b) - freshAt(a);
    const avail = cat.filter((p) => p.status !== "out");
    const fresh = SINCE ? avail.filter((p) => freshAt(p) > SINCE && (!isSoon(p) || +new Date(p.publishedAt) > SINCE)) : [];
    if (fresh.length) return { kind: "new" as const, list: [...fresh].sort(sort).slice(0, 12), n: fresh.length };
    if (interests.length) {
      const mine = avail.filter((p) => interests.includes(p.category)).sort(sort).slice(0, 12);
      if (mine.length) return { kind: "mine" as const, list: mine, n: mine.length };
    }
    return null;
  }, [cat, s.merchants, s.follows, commune, interests]);
  if (!view) return null;
  const labels = CATEGORIES.filter((c) => interests.includes(c.id)).map((c) => c.label);
  const hint = [s.follows.length ? "commerces suivis" : "", labels.length ? "vos catégories" : "", commune ? commune : ""].filter(Boolean);
  return (
    <section className="sec foryou">
      <SectionHead
        title={view.kind === "new"
          ? <span className="foryou-t">Nouveau depuis votre dernière visite <em className="foryou-n">{pl(view.n, "nouveauté", "nouveautés")}</em></span>
          : "Pour vous"}
        sub={view.kind === "new"
          ? (hint.length ? `${(h => h[0].toUpperCase() + h.slice(1))(hint.join(", "))} en premier` : "Les arrivages publiés depuis votre passage")
          : `Dans vos catégories : ${labels.slice(0, 3).join(", ")}${labels.length > 3 ? "…" : ""}`}
        action={<button className="link" onClick={onEdit}><Settings2 size={14} /> Mes goûts</button>}
      />
      <Rail>{view.list.map((p) => <ProductCard key={p.id} p={p} />)}</Rail>
    </section>
  );
}

// ---------- Cartes fantômes ----------
export function SkeletonCard() {
  return (
    <div className="pcard sk-card" aria-hidden>
      <div className="sk sk-media" />
      <div className="pcard-body"><div className="sk sk-line" style={{ width: "40%" }} /><div className="sk sk-line" style={{ width: "85%" }} /><div className="sk sk-line" style={{ width: "60%" }} /></div>
    </div>
  );
}
export function SkeletonGrid({ n = 8 }: { n?: number }) {
  return <div className="grid grid-explore" aria-busy="true" aria-label="Chargement">{Array.from({ length: n }, (_, i) => <SkeletonCard key={i} />)}</div>;
}
export function HomeSkeleton() {
  return (
    <div aria-busy="true" aria-label="Chargement des arrivages">
      {[0, 1].map((k) => (
        <section key={k} className="sec">
          <div className="sk sk-title" />
          <div className="rail sk-rail">{Array.from({ length: 4 }, (_, i) => <SkeletonCard key={i} />)}</div>
        </section>
      ))}
    </div>
  );
}
