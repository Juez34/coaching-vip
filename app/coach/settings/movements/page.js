"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { supabase } from "../../../../lib/supabase";
import { normalizeMovementName } from "../../../../lib/sessionProgress";

const SUGGESTED_MOVEMENTS = ["Squat", "Back squat", "Squat avant", "Développé couché", "Bench press", "Développé incliné", "Soulevé de terre", "Deadlift", "Rowing barre", "Tirage horizontal", "Tirage vertical", "Tractions", "Dips", "Développé militaire", "Overhead press", "Hip thrust", "Presse à cuisses", "Fentes", "Leg curl", "Leg extension", "Clean", "Snatch"];

export default function CoachMovementSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [coachId, setCoachId] = useState(null);
  const [movements, setMovements] = useState([]);
  const [draft, setDraft] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { window.location.assign("/login"); return; }
      const { data, error } = await supabase.from("profiles").select("tracked_movements").eq("id", user.id).maybeSingle();
      if (!active) return;
      if (error) setMessage(error.message);
      setCoachId(user.id);
      setMovements(Array.isArray(data?.tracked_movements) ? data.tracked_movements : []);
      setLoading(false);
    }
    load();
    return () => { active = false; };
  }, []);

  const addMovement = (value = draft) => {
    const name = String(value || "").trim();
    if (!name || movements.some((item) => normalizeMovementName(item) === normalizeMovementName(name))) return;
    setMovements((current) => [...current, name]);
    setDraft("");
    setMessage("");
  };

  const addSuggestions = () => {
    setMovements((current) => {
      const known = new Set(current.map(normalizeMovementName));
      return [...current, ...SUGGESTED_MOVEMENTS.filter((item) => !known.has(normalizeMovementName(item)))];
    });
  };

  const save = async () => {
    if (!coachId) return;
    setSaving(true);
    setMessage("");
    const { error } = await supabase.from("profiles").update({ tracked_movements: movements }).eq("id", coachId);
    setSaving(false);
    setMessage(error ? error.message : "Catalogue enregistré. Le suivi des élèves est recalculé à partir de cette liste.");
  };

  if (loading) return <div className="min-h-screen bg-slate-950 flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-amber-400" /></div>;

  return <main className="min-h-screen bg-slate-950 px-4 py-6 text-slate-100 sm:px-6"><div className="mx-auto max-w-3xl space-y-6 pb-20">
    <Link href="/coach" className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-amber-300"><ArrowLeft className="h-4 w-4" />Retour au tableau de bord</Link>
    <header className="rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6"><p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">Réglages coach</p><h1 className="mt-2 text-2xl font-black text-white">Mouvements à suivre</h1><p className="mt-2 text-xs leading-relaxed text-slate-400">Seuls les exercices dont le nom correspond à un mouvement de ce catalogue apparaîtront dans le suivi et l’export Calc. Les échauffements, intervalles et retours au calme restent hors suivi, sauf si vous les ajoutez ici.</p></header>
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
      <form onSubmit={(event) => { event.preventDefault(); addMovement(); }} className="flex flex-col gap-2 sm:flex-row"><input value={draft} onChange={(event) => setDraft(event.target.value)} list="suggested-movement-names" placeholder="Ex. Développé couché" className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-sm text-white outline-none focus:border-amber-400"/><datalist id="suggested-movement-names">{SUGGESTED_MOVEMENTS.map((item) => <option key={item} value={item} />)}</datalist><button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/30 px-4 py-3 text-xs font-bold text-amber-300 hover:bg-amber-400/10"><Plus className="h-4 w-4"/>Ajouter</button></form>
      <button type="button" onClick={addSuggestions} className="text-xs font-bold text-slate-300 underline decoration-slate-600 underline-offset-4 hover:text-amber-300">Ajouter les mouvements principaux proposés</button>
      <ul className="grid gap-2 sm:grid-cols-2">{movements.map((movement) => <li key={normalizeMovementName(movement)} className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2.5"><span className="text-xs font-semibold text-white">{movement}</span><button type="button" onClick={() => setMovements((current) => current.filter((item) => normalizeMovementName(item) !== normalizeMovementName(movement)))} aria-label={"Retirer " + movement + " du suivi"} title="Exclure du suivi" className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-400/10 hover:text-rose-300"><Trash2 className="h-4 w-4"/></button></li>)}</ul>
      {!movements.length && <p className="rounded-xl border border-dashed border-slate-700 p-5 text-center text-xs text-slate-500">Le catalogue est vide. Aucun exercice ne sera suivi.</p>}
      <div className="flex flex-col gap-3 border-t border-slate-800 pt-4 sm:flex-row sm:items-center sm:justify-between"><p aria-live="polite" className="text-xs text-slate-400">{message}</p><button type="button" onClick={save} disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-xs font-black text-slate-950 hover:bg-amber-300 disabled:opacity-60"><Save className="h-4 w-4"/>{saving ? "Enregistrement…" : "Enregistrer le catalogue"}</button></div>
    </section>
  </div></main>;
}
