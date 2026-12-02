"use client";

import React, { useEffect, useMemo, useState } from "react";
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
  const [categories, setCategories] = useState([]);
  const [movementCategoryMap, setMovementCategoryMap] = useState({});
  const [draft, setDraft] = useState("");
  const [categoryDraft, setCategoryDraft] = useState("");
  const [catalogSearch, setCatalogSearch] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { window.location.assign("/login"); return; }
      const { data, error } = await supabase.from("profiles")
        .select("tracked_movements, tracked_movement_categories, tracked_movement_category_map")
        .eq("id", user.id).maybeSingle();
      if (!active) return;
      if (error) setMessage(error.message);
      setCoachId(user.id);
      setMovements(Array.isArray(data?.tracked_movements) ? data.tracked_movements : []);
      setCategories(Array.isArray(data?.tracked_movement_categories) ? data.tracked_movement_categories : []);
      const savedMap = data?.tracked_movement_category_map;
      setMovementCategoryMap(savedMap && typeof savedMap === "object" && !Array.isArray(savedMap) ? savedMap : {});
      setLoading(false);
    }
    load();
    return () => { active = false; };
  }, []);

  const visibleMovements = useMemo(() => {
    const query = normalizeMovementName(catalogSearch);
    return movements.filter((movement) => !query || normalizeMovementName(movement).includes(query));
  }, [movements, catalogSearch]);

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
  const addCategory = () => {
    const name = String(categoryDraft || "").trim();
    if (!name || categories.some((item) => normalizeMovementName(item) === normalizeMovementName(name))) return;
    setCategories((current) => [...current, name]);
    setCategoryDraft("");
    setMessage("");
  };
  const removeCategory = (category) => {
    setCategories((current) => current.filter((item) => item !== category));
    setMovementCategoryMap((current) => Object.fromEntries(Object.entries(current).filter(([, value]) => value !== category)));
  };
  const setMovementCategory = (movement, category) => {
    setMovementCategoryMap((current) => {
      const next = { ...current };
      if (category) next[movement] = category;
      else delete next[movement];
      return next;
    });
  };
  const removeMovement = (movement) => {
    setMovements((current) => current.filter((item) => normalizeMovementName(item) !== normalizeMovementName(movement)));
    setMovementCategoryMap((current) => Object.fromEntries(Object.entries(current).filter(([name]) => normalizeMovementName(name) !== normalizeMovementName(movement))));
  };
  const save = async () => {
    if (!coachId) return;
    setSaving(true);
    setMessage("");
    const allowedNames = new Set(movements.map(normalizeMovementName));
    const allowedCategories = new Set(categories);
    const cleanMap = Object.fromEntries(Object.entries(movementCategoryMap).filter(([name, category]) => allowedNames.has(normalizeMovementName(name)) && allowedCategories.has(category)));
    const { error } = await supabase.from("profiles").update({
      tracked_movements: movements,
      tracked_movement_categories: categories,
      tracked_movement_category_map: cleanMap,
    }).eq("id", coachId);
    setSaving(false);
    setMessage(error ? error.message : "Catalogue enregistré. Les catégories sont disponibles dans le suivi des élèves.");
  };

  if (loading) return <div className="min-h-screen bg-slate-950 flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-amber-400" /></div>;

  return <main className="min-h-screen bg-slate-950 px-4 py-6 text-slate-100 sm:px-6"><div className="mx-auto max-w-4xl space-y-6 pb-20">
    <Link href="/coach" className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-amber-300"><ArrowLeft className="h-4 w-4" />Retour au tableau de bord</Link>
    <header className="rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6"><p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">Réglages coach</p><h1 className="mt-2 text-2xl font-black text-white">Catalogue de mouvements</h1><p className="mt-2 text-xs leading-relaxed text-slate-400">Gérez les mouvements proposés lors de la création des séances, organisez-les par catégories et choisissez ceux qui apparaîtront dans le suivi et l’export Calc.</p></header>

    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
      <div><h2 className="text-sm font-black text-white">Catégories</h2><p className="mt-1 text-xs text-slate-400">Créez vos groupes musculaires ou catégories (ex. Dos, Membres supérieurs, Abdos).</p></div>
      <form onSubmit={(event) => { event.preventDefault(); addCategory(); }} className="flex flex-col gap-2 sm:flex-row">
        <input value={categoryDraft} onChange={(event) => setCategoryDraft(event.target.value)} placeholder="Nom d’une catégorie" className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-sm text-white outline-none focus:border-amber-400" />
        <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/30 px-4 py-3 text-xs font-bold text-amber-300 hover:bg-amber-400/10"><Plus className="h-4 w-4" />Ajouter une catégorie</button>
      </form>
      {categories.length ? <ul className="flex flex-wrap gap-2">{categories.map((category) => <li key={category} className="inline-flex items-center gap-2 rounded-xl border border-violet-400/25 bg-violet-400/10 px-3 py-2 text-xs font-semibold text-violet-100">{category}<button type="button" onClick={() => removeCategory(category)} aria-label={"Supprimer la catégorie " + category} title="Supprimer la catégorie" className="text-slate-400 hover:text-rose-300"><Trash2 className="h-3.5 w-3.5" /></button></li>)}</ul> : <p className="rounded-xl border border-dashed border-slate-700 p-4 text-center text-xs text-slate-500">Aucune catégorie créée pour le moment.</p>}
    </section>

    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
      <div><h2 className="text-sm font-black text-white">Mouvements suivis</h2><p className="mt-1 text-xs text-slate-400">Les exercices correspondants seront regroupés dans le suivi de l’élève. Les échauffements, intervalles et retours au calme restent exclus sauf ajout volontaire au catalogue.</p></div>
      <form onSubmit={(event) => { event.preventDefault(); addMovement(); }} className="flex flex-col gap-2 sm:flex-row">
        <input value={draft} onChange={(event) => setDraft(event.target.value)} list="suggested-movement-names" placeholder="Ex. Développé couché" className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-sm text-white outline-none focus:border-amber-400" />
        <datalist id="suggested-movement-names">{SUGGESTED_MOVEMENTS.map((item) => <option key={item} value={item} />)}</datalist>
        <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/30 px-4 py-3 text-xs font-bold text-amber-300 hover:bg-amber-400/10"><Plus className="h-4 w-4" />Ajouter</button>
      </form>
      <button type="button" onClick={addSuggestions} className="text-xs font-bold text-slate-300 underline decoration-slate-600 underline-offset-4 hover:text-amber-300">Ajouter les mouvements principaux proposés</button>
      <input value={catalogSearch} onChange={(event) => setCatalogSearch(event.target.value)} placeholder="Rechercher dans le catalogue…" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white outline-none focus:border-amber-400" />
      <ul className="grid gap-2 sm:grid-cols-2">{visibleMovements.map((movement) => <li key={normalizeMovementName(movement)} className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950 p-3 sm:flex-row sm:items-center sm:justify-between">
        <span className="min-w-0 truncate text-xs font-semibold text-white">{movement}</span>
        <div className="flex shrink-0 items-center gap-2">
          <select aria-label={"Catégorie de " + movement} value={movementCategoryMap[movement] || ""} onChange={(event) => setMovementCategory(movement, event.target.value)} className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-[11px] text-slate-200 sm:w-44">
            <option value="">Non classé</option>
            {categories.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
          <button type="button" onClick={() => removeMovement(movement)} aria-label={"Retirer " + movement + " du suivi"} title="Retirer du catalogue et du suivi" className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-400/10 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button>
        </div>
      </li>)}</ul>
      {!movements.length && <p className="rounded-xl border border-dashed border-slate-700 p-5 text-center text-xs text-slate-500">Le catalogue est vide. Aucun exercice ne sera suivi.</p>}
      {!!movements.length && !visibleMovements.length && <p className="text-center text-xs text-slate-500">Aucun mouvement ne correspond à cette recherche.</p>}
      <div className="flex flex-col gap-3 border-t border-slate-800 pt-4 sm:flex-row sm:items-center sm:justify-between"><p aria-live="polite" className="text-xs text-slate-400">{message}</p><button type="button" onClick={save} disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-xs font-black text-slate-950 hover:bg-amber-300 disabled:opacity-60"><Save className="h-4 w-4" />{saving ? "Enregistrement…" : "Enregistrer le catalogue"}</button></div>
    </section>
  </div></main>;
}
