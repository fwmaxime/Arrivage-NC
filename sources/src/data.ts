// Référentiels ARRIVAGE (catégories, communes, forfaits) et utilitaires.
import {
  Laptop, Gamepad2, Smartphone, Shirt, Footprints, Sofa, Car, Hammer,
  ShoppingBasket, Sparkles, Dumbbell, Sailboat, Refrigerator, Puzzle, UtensilsCrossed,
} from "lucide-react";
import type { Deal } from "./deals";

export type CategoryId =
  | "hightech" | "gaming" | "telephonie" | "mode" | "sneakers" | "maison" | "auto"
  | "bricolage" | "alimentation" | "beaute" | "sport" | "nautisme" | "electromenager" | "loisirs" | "restauration";

export const CATEGORIES: { id: CategoryId; label: string; icon: any; tint: string }[] = [
  { id: "hightech", label: "High-tech", icon: Laptop, tint: "#DCE3DE" },
  { id: "gaming", label: "Gaming", icon: Gamepad2, tint: "#D9DDE6" },
  { id: "telephonie", label: "Téléphonie", icon: Smartphone, tint: "#E2E0DA" },
  { id: "mode", label: "Mode", icon: Shirt, tint: "#EADFD6" },
  { id: "sneakers", label: "Sneakers", icon: Footprints, tint: "#EFDCCF" },
  { id: "maison", label: "Maison et décoration", icon: Sofa, tint: "#E6E1D3" },
  { id: "auto", label: "Automobile", icon: Car, tint: "#DADDD9" },
  { id: "bricolage", label: "Bricolage", icon: Hammer, tint: "#E8E0CC" },
  { id: "alimentation", label: "Alimentation", icon: ShoppingBasket, tint: "#E4E6D2" },
  { id: "beaute", label: "Beauté", icon: Sparkles, tint: "#EEDDDA" },
  { id: "sport", label: "Sport", icon: Dumbbell, tint: "#D7E2DC" },
  { id: "nautisme", label: "Nautisme", icon: Sailboat, tint: "#D3E1E3" },
  { id: "electromenager", label: "Électroménager", icon: Refrigerator, tint: "#DFE3E3" },
  { id: "loisirs", label: "Loisirs", icon: Puzzle, tint: "#E5DCE3" },
  { id: "restauration", label: "Restaurants", icon: UtensilsCrossed, tint: "#F0DCCB" },
];
export const catById = (id: string) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];

// Les 33 communes de Nouvelle-Calédonie : le Grand Nouméa d'abord, puis les autres par ordre alphabétique
export const COMMUNES = [
  "Nouméa", "Dumbéa", "Païta", "Mont-Dore",
  "Bélep", "Boulouparis", "Bourail", "Canala", "Farino", "Hienghène", "Houaïlou", "Île des Pins", "Kaala-Gomen", "Koné", "Kouaoua", "Koumac",
  "La Foa", "Lifou", "Maré", "Moindou", "Ouégoa", "Ouvéa", "Poindimié", "Ponérihouen", "Pouébo", "Pouembout", "Poum", "Poya", "Sarraméa", "Thio", "Touho", "Voh", "Yaté",
];

export type Status = "today" | "new" | "restock" | "soon" | "limited" | "out";
export const STATUSES: { id: Status; label: string }[] = [
  { id: "today", label: "Arrivé aujourd'hui" },
  { id: "new", label: "Nouvel arrivage" },
  { id: "restock", label: "De retour en stock" },
  { id: "soon", label: "Bientôt disponible" },
  { id: "limited", label: "Plus que quelques-uns" },
  { id: "out", label: "Épuisé" },
];
export const statusLabel = (s: string) => STATUSES.find((x) => x.id === s)?.label || s;

// Statuts qui vieillissent tout seuls : « Arrivé aujourd'hui » devient « Arrivé hier », « Arrivé il y a 3 jours »…
// Calculé à l'affichage à partir de la date d'arrivage : rien à faire côté commerçant ni côté serveur.
// Les jours sont comptés à l'heure de Nouméa (Pacific/Noumea), quel que soit le fuseau de l'appareil.
export const NC_TZ = "Pacific/Noumea";
let ncFmt: Intl.DateTimeFormat | null = null;
// Jour calendaire à Nouméa, au format AAAA-MM-JJ
export const ncDay = (d: string | number | Date = Date.now()) => {
  const x = new Date(d);
  try { return (ncFmt ||= new Intl.DateTimeFormat("en-CA", { timeZone: NC_TZ, year: "numeric", month: "2-digit", day: "2-digit" })).format(x); }
  catch { return new Date(x.getTime() + 11 * 3600e3).toISOString().slice(0, 10); } // Nouméa = UTC+11, sans heure d'été
};
// Date choisie dans un formulaire (AAAA-MM-JJ) → 8 h du matin à Nouméa
export const ncMorning = (day: string) => new Date(day + "T08:00:00+11:00").toISOString();
const dayNum = (day: string) => Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) / 864e5;
export const daysSince = (iso: string) => dayNum(ncDay()) - dayNum(ncDay(iso));
const ago = (n: number) => n <= 0 ? "aujourd'hui" : n === 1 ? "hier" : n < 7 ? `il y a ${n} jours` : n < 30 ? `il y a ${Math.floor(n / 7)} semaine${n >= 14 ? "s" : ""}` : n < 365 ? `il y a ${Math.floor(n / 30)} mois` : "il y a plus d'un an";
// Arrivage daté dans le futur (demain ou plus tard), quel que soit le statut choisi : affiché « Arrive dans N jours » jusqu'au jour J
export const isUpcoming = (p: { status: Status; arrivedAt: string; deal?: unknown }) => !p.deal && p.status !== "out" && !!p.arrivedAt && !isNaN(+new Date(p.arrivedAt)) && daysSince(p.arrivedAt) < 0;
// Pas encore en magasin : statut « Bientôt disponible », ou arrivage daté dans le futur
export const isSoon = (p: { status: Status; arrivedAt: string; deal?: unknown }) => p.status === "soon" || isUpcoming(p);
// Statut réel du moment (pour les filtres et les couleurs) : un arrivage daté de demain est « bientôt disponible » jusqu'au jour J,
// puis reprend le statut choisi ; un arrivage « du jour » devient « nouvel arrivage » dès le lendemain.
export const liveStatus = (p: { status: Status; arrivedAt: string; deal?: unknown }): Status => (isUpcoming(p) ? "soon" : p.status === "today" && daysSince(p.arrivedAt) >= 1 ? "new" : p.status);
// « Arrive demain », « Arrive dans 3 jours » (vide si l'arrivage n'est pas dans le futur)
export const arrivesIn = (arrivedAt: string) => { const n = -daysSince(arrivedAt); return n === 1 ? "Arrive demain" : n > 1 ? `Arrive dans ${n} jours` : ""; };
export function statusText(status: string, arrivedAt?: string) {
  if (!arrivedAt || isNaN(+new Date(arrivedAt))) return statusLabel(status);
  const n = daysSince(arrivedAt);
  if (n < 0 && status !== "out") return arrivesIn(arrivedAt);
  switch (status) {
    case "today": case "new": return n <= 0 ? "Arrivé aujourd'hui" : "Arrivé " + ago(n);
    case "restock": return "De retour " + ago(n);
    case "soon": return n === 0 ? "Arrive aujourd'hui" : "Arrivage annoncé, à confirmer";
    default: return statusLabel(status);
  }
}

// Forfait Enseigne mis de côté le 30/11/2026 (voir Admin > Idées) : passer à true pour le réactiver
export const ENSEIGNE_ON = false;

export type PlanId = "free" | "starter" | "business" | "premium" | "enseigne";
export const PLANS: {
  id: PlanId; name: string; price: number; quota: number | null; tagline: string; features: string[];
  custom?: boolean; // sur devis : pas dans la grille des forfaits, attribué par l'admin
  can: { stats: "none" | "basic" | "advanced" | "detailed"; schedule: boolean; sponsored: boolean; demand: boolean; multiStore: boolean; alerts: boolean; team: boolean; bulkImport: boolean; live?: boolean };
}[] = [
  { id: "free", name: "Gratuit", price: 0, quota: 2, tagline: "Pour être présent sur ARRIVAGE",
    features: ["Fiche commerçant", "2 publications par mois", "Présence dans les recherches", "Fonctionnalités essentielles"],
    can: { stats: "none", schedule: false, sponsored: false, demand: false, multiStore: false, alerts: false, team: false, bulkImport: false } },
  { id: "starter", name: "Starter", price: 1900, quota: 10, tagline: "Pour les petits commerces réguliers",
    features: ["10 publications par mois", "Statistiques basiques", "Gestion des arrivages", "Fiche commerçant personnalisable"],
    can: { stats: "basic", schedule: false, sponsored: false, demand: false, multiStore: false, alerts: false, team: false, bulkImport: false } },
  { id: "business", name: "Business", price: 7900, quota: null, tagline: "Pour les commerces qui publient chaque semaine",
    features: ["Publications illimitées", "Statistiques avancées", "Programmation des publications", "Alertes produits déclenchées", "Outils professionnels de gestion"],
    can: { stats: "advanced", schedule: true, sponsored: false, demand: false, multiStore: false, alerts: true, team: false, bulkImport: false } },
  { id: "premium", name: "Premium", price: 14900, quota: null, tagline: "Pour les commerces à plusieurs points de vente",
    features: ["Toutes les fonctionnalités Business", "Publications sponsorisées", "Mises en avant prioritaires identifiées", "Comptes employés (jusqu'à 10)", "Import du catalogue depuis Excel", "Analyse de la demande locale", "Plusieurs points de vente", "Statistiques détaillées", "Personnalisation avancée"],
    can: { stats: "detailed", schedule: true, sponsored: true, demand: true, multiStore: true, alerts: true, team: true, bulkImport: true } },
  { id: "enseigne", name: "Enseigne", price: 79900, quota: null, custom: true, tagline: "Pour les grandes surfaces : le stock en temps réel",
    features: ["Toutes les fonctionnalités Premium", "Stock en temps réel, branché sur votre logiciel de stock", "Stock affiché magasin par magasin", "Jusqu'à 3 magasins inclus (+ 19 900 F par magasin en plus)", "Comptes employés (jusqu'à 25)", "Place réservée dans « À la une »", "Rapport mensuel de la demande", "Interlocuteur dédié chez ARRIVAGE"],
    can: { stats: "detailed", schedule: true, sponsored: true, demand: true, multiStore: true, alerts: true, team: true, bulkImport: true, live: ENSEIGNE_ON } },
];
// Forfaits proposés en libre choix (l'Enseigne est sur devis)
export const PUBLIC_PLANS = PLANS.filter((p) => !p.custom);
// Premium et Enseigne : publications sponsorisées, équipe, etc.
export const topPlan = (id?: string | null) => id === "premium" || id === "enseigne";
// Prix mensuel de l'offre Enseigne selon le nombre de magasins
export const enseignePrice = (stores: number) => 79900 + Math.max(0, stores - 3) * 19900;
// Forfaits proposés dans les listes de l'admin (Enseigne seulement si activé, ou si le commerce l'a déjà)
export const plansFor = (current?: string | null) => PLANS.filter((p) => !p.custom || ENSEIGNE_ON || p.id === current);
export const planById = (id: string) => PLANS.find((p) => p.id === id) || PLANS[0];

export interface Merchant {
  id: string; name: string; tagline: string; description: string; commune: string; address: string;
  hours: string[]; phone: string; email: string; categories: CategoryId[]; color: string; ink: string;
  shape: "round" | "square" | "pill"; plan: PlanId; status: "active" | "suspended" | "pending" | "rejected"; verified: boolean; siret?: string; contactName?: string; appliedAt?: string; rejectReason?: string; source?: "inscription" | "admin";
  followersBase: number; joinedAt: string; addressVerified: boolean; stores: string[]; logo?: string; ownerId?: string; planRequest?: PlanId | null; planRequestAt?: string | null; planRequestNote?: string | null;
  shopUrl?: string; // boutique en ligne ou page de paiement par défaut du commerçant
}

export interface Product {
  id: string; name: string; brand: string; category: CategoryId; merchantId: string; price: number;
  status: Status; qty?: number | null; description: string; tags: string[]; arrivedAt: string;
  updatedAt: string; publishedAt: string; createdAt: string; state: "published" | "draft" | "scheduled" | "hidden";
  scheduledAt?: string | null; sponsored: boolean; featured: boolean; images: string[]; store?: string;
  views: number; favBase: number; contacts: number; alertHits: number;
  tryOn?: boolean; // essayable en magasin
  sku?: string; // code article ou code-barres (lien avec le logiciel de stock de l'enseigne)
  stockByStore?: Record<string, number> | null; // stock par magasin, envoyé par le logiciel de l'enseigne
  syncedAt?: string | null; // dernière mise à jour automatique du stock (stock en direct)
  buyUrl?: string; // lien d'achat : page de paiement du commerçant (le client paie directement le commerce)
  deal?: Deal | null; // promotion flash ou offre limitée (restaurants : plat du jour, suggestion du week-end…)
}

export interface DemandItem { query: string; category: CategoryId; searches: number; alerts: number; avgBudget: number; communes: Record<string, number>; trend: number }
export const fmtXPF = (n: number) => Math.round(n || 0).toLocaleString("fr-FR").replace(/ | /g, " ") + " F";
export const fmtNum = (n: number) => Math.round(n || 0).toLocaleString("fr-FR");
const tzOk = (() => { try { new Date().toLocaleDateString("fr-FR", { timeZone: NC_TZ }); return true; } catch { return false; } })();
export const ncOpts = (o: Intl.DateTimeFormatOptions): Intl.DateTimeFormatOptions => (tzOk ? { ...o, timeZone: NC_TZ } : o);
export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", ncOpts({ day: "numeric", month: "short" }));
export const fmtDateLong = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", ncOpts({ weekday: "long", day: "numeric", month: "long" }));
export function fmtRel(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 0) {
    const days = Math.ceil(-diff / 86400);
    return days <= 1 ? "demain" : `dans ${days} j`;
  }
  if (diff < 60) return "à l'instant";
  if (diff < 3600) return `il y a ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `il y a ${Math.floor(diff / 3600)} h`;
  const days = Math.floor(diff / 86400);
  return days === 1 ? "hier" : `il y a ${days} j`;
}
export const norm = (s: string) => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

// Produits d'habillement fictifs essayables en magasin

// Lien d'achat sûr (https uniquement) : celui du produit, sinon celui du commerce
export const safeUrl = (u?: string) => { const x = (u || "").trim(); try { const url = new URL(x); return url.protocol === "https:" ? url.href : ""; } catch { return ""; } };
export const buyLink = (p: { buyUrl?: string; tryOn?: boolean }, m?: { shopUrl?: string }) => p.tryOn ? "" : safeUrl(p.buyUrl) || safeUrl(m?.shopUrl);

// Demandes de changement de forfait en attente (commerces actifs ou suspendus) : listées ici et comptées dans la pastille « Commerçants »
export const planRequests = (list: Merchant[]): Merchant[] => list.filter((m) => m.planRequest && m.planRequest !== m.plan && (m.status === "active" || m.status === "suspended"))
  .sort((a, b) => +new Date(a.planRequestAt || 0) - +new Date(b.planRequestAt || 0));


// Nombre + mot accordé : pl(2, "signalement ouvert", "signalements ouverts") → « 2 signalements ouverts » (plus de « (s) »)
export const pl = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;
