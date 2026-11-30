// Admin > Idées : bloc-notes privé des administrateurs pour les idées à faire plus tard.
// Côté serveur : supabase/idees.sql (table « admin_ideas », lisible uniquement par les admins).
import React, { useEffect, useState } from "react";
import { Lightbulb, Plus, Pencil, Trash2, Info } from "lucide-react";
import { fmtRel } from "./data";
import { useStore } from "./store";
import { sb } from "./backend";
import { Btn, IconBtn, Modal, Field, Empty, Confirm, cx } from "./ui";

type IdeaStatus = "later" | "doing" | "done";
interface Idea { id: string; title: string; body: string; status: IdeaStatus; created_at: string; updated_at: string }
const STATUS: { id: IdeaStatus; l: string }[] = [
  { id: "later", l: "Plus tard" },
  { id: "doing", l: "En cours" },
  { id: "done", l: "Fait" },
];
const missing = (e: any) => /admin_ideas|schema cache|does not exist|42P01|PGRST20/i.test(String(e?.message || e?.code || ""));

export function AdminIdeasPage() {
  const { toast } = useStore();
  const [rows, setRows] = useState<Idea[] | null>(null);
  const [notReady, setNotReady] = useState(false);
  const [filter, setFilter] = useState<IdeaStatus | "all">("all");
  const [edit, setEdit] = useState<Partial<Idea> | null>(null);
  const [del, setDel] = useState<Idea | null>(null);
  const [busy, setBusy] = useState(false);
  const load = async () => {
    if (!sb) { setRows([]); return; }
    const { data, error } = await sb.from("admin_ideas").select("*").order("created_at", { ascending: false });
    if (error) { if (missing(error)) setNotReady(true); else toast("Chargement impossible. Vérifiez votre connexion.", "warn"); setRows([]); return; }
    setNotReady(false); setRows(data as Idea[]);
  };
  useEffect(() => { load(); }, []);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sb || !edit) return;
    const title = (edit.title || "").trim();
    if (!title) { toast("Donnez un titre à l'idée", "warn"); return; }
    setBusy(true);
    const row = { title: title.slice(0, 160), body: (edit.body || "").trim(), status: edit.status || "later", updated_at: new Date().toISOString() };
    const { error } = edit.id ? await sb.from("admin_ideas").update(row).eq("id", edit.id) : await sb.from("admin_ideas").insert(row);
    setBusy(false);
    if (error) { toast(missing(error) ? "Le script supabase/idees.sql n'est pas encore lancé" : "Enregistrement impossible. Réessayez.", "warn"); return; }
    toast(edit.id ? "Idée mise à jour" : "Idée ajoutée", "ok"); setEdit(null); load();
  };
  const setStatus = async (i: Idea, status: IdeaStatus) => {
    if (!sb) return;
    const { error } = await sb.from("admin_ideas").update({ status, updated_at: new Date().toISOString() }).eq("id", i.id);
    if (error) { toast("Modification impossible. Réessayez.", "warn"); return; }
    load();
  };
  const remove = async (i: Idea) => {
    if (!sb) return;
    const { error } = await sb.from("admin_ideas").delete().eq("id", i.id);
    if (error) { toast("Suppression impossible. Réessayez.", "warn"); return; }
    toast("Idée supprimée", "info"); load();
  };
  const list = (rows || []).filter((i) => filter === "all" || i.status === filter);
  const count = (st: IdeaStatus) => (rows || []).filter((i) => i.status === st).length;
  return (
    <div className="page">
      <div className="page-head">
        <div><h1 className="page-title">Idées</h1><p className="muted">Les idées à faire plus tard, pour ne rien oublier. Seuls les administrateurs les voient.</p></div>
        <Btn icon={Plus} onClick={() => setEdit({ status: "later" })} disabled={notReady}>Nouvelle idée</Btn>
      </div>
      {notReady && <div className="lock-panel"><Info size={18} /><span>Cette page a besoin du script <b>supabase/idees.sql</b>. Lancez-le une fois dans Supabase (SQL Editor, New query, Run), puis rechargez la page.</span></div>}
      {!notReady && <div className="seg" role="tablist" style={{ marginBottom: 14 }}>
        <button role="tab" aria-selected={filter === "all"} className={cx(filter === "all" && "is-on")} onClick={() => setFilter("all")}>Toutes</button>
        {STATUS.map((st) => <button key={st.id} role="tab" aria-selected={filter === st.id} className={cx(filter === st.id && "is-on")} onClick={() => setFilter(st.id)}>{st.l} ({count(st.id)})</button>)}
      </div>}
      {rows === null ? <p className="muted">Chargement…</p> : !notReady && list.length === 0 ? (
        <Empty icon={Lightbulb} title={filter === "all" ? "Aucune idée pour l'instant" : "Aucune idée dans cette liste"} body="Notez ici ce que vous voulez faire plus tard : une offre, une fonction, un partenariat." />
      ) : (
        <div className="idea-list">
          {list.map((i) => {
            return (
              <article key={i.id} className={cx("idea-card", i.status === "done" && "is-done")}>
                <div className="idea-head">
                  <h3>{i.title}</h3>
                  <div className="row" style={{ gap: 4 }}>
                    <IconBtn icon={Pencil} label="Modifier" onClick={() => setEdit(i)} />
                    <IconBtn icon={Trash2} label="Supprimer" onClick={() => setDel(i)} />
                  </div>
                </div>
                {i.body && <div className="idea-body">{i.body}</div>}
                <div className="idea-foot">
                  <label className="small muted">Statut : <select className="select select-sm" value={i.status} onChange={(e) => setStatus(i, e.target.value as IdeaStatus)} aria-label="Statut de l'idée">{STATUS.map((x) => <option key={x.id} value={x.id}>{x.l}</option>)}</select></label>
                  <span className="micro muted">Notée {fmtRel(i.created_at)}{i.updated_at !== i.created_at ? ` · modifiée ${fmtRel(i.updated_at)}` : ""}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Modifier l'idée" : "Nouvelle idée"} wide>
        {edit && <form onSubmit={save} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <Field label="Titre" htmlFor="idea-title"><input id="idea-title" value={edit.title || ""} onChange={(e) => setEdit({ ...edit, title: e.target.value })} maxLength={160} placeholder="Ex. Offre pour les grandes surfaces" autoFocus /></Field>
          <Field label="Détails" htmlFor="idea-body" hint="Prix, étapes, contacts, liens…"><textarea id="idea-body" rows={10} value={edit.body || ""} onChange={(e) => setEdit({ ...edit, body: e.target.value })} /></Field>
          <Field label="Statut" htmlFor="idea-status"><select id="idea-status" value={edit.status || "later"} onChange={(e) => setEdit({ ...edit, status: e.target.value as IdeaStatus })}>{STATUS.map((x) => <option key={x.id} value={x.id}>{x.l}</option>)}</select></Field>
          <div className="row-end"><Btn variant="ghost" onClick={() => setEdit(null)}>Annuler</Btn><Btn type="submit" disabled={busy}>{edit.id ? "Enregistrer" : "Ajouter"}</Btn></div>
        </form>}
      </Modal>
      <Confirm open={!!del} title="Supprimer cette idée ?" body={del ? `« ${del.title} » sera effacée définitivement.` : ""} confirmLabel="Supprimer" danger onConfirm={() => { if (del) remove(del); setDel(null); }} onClose={() => setDel(null)} />
    </div>
  );
}
