"use client";
import React, { useEffect, useState } from "react";
import { supabase } from "../../../lib/supabase";
import { Plus, ArrowLeft, ArrowUp, ArrowDown, Loader2, Dumbbell, Trash2, MessageSquare } from "lucide-react";
import Link from "next/link";
import DatePickerField from "../../../components/DatePickerField";
import { localDateKey } from "../../../lib/sessionCalendar";
import { getExerciseFormat, isOpenFormatExercise } from "../../../lib/exerciseFormat";

export default function ClientCreateWorkoutPage() {
  const [title, setTitle] = useState("");
  const [coachNote, setCoachNote] = useState("");
  const [sessionDate, setSessionDate] = useState("");
  const [availableCoaches, setAvailableCoaches] = useState([]);
  const [selectedCoachIds, setSelectedCoachIds] = useState([]);
  const [primaryCoachId, setPrimaryCoachId] = useState(null);
  const [exercises, setExercises] = useState([
    { name: "", sets: 4, reps: "10-12", target_weight: "20kg", coach_comment: "", superset_group: null }
  ]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setSessionDate(localDateKey(new Date()) || "");
  }, []);

  useEffect(() => {
    async function loadCoaches() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const [{ data: profile }, { data: assignments }] = await Promise.all([
        supabase.from("profiles").select("coach_id").eq("id", user.id).maybeSingle(),
        supabase.from("student_coaches").select("coach_id").eq("student_id", user.id),
      ]);
      setPrimaryCoachId(profile?.coach_id || null);
      const ids = [...new Set([profile?.coach_id, ...(assignments || []).map((item) => item.coach_id)].filter(Boolean))];
      if (!ids.length) return;
      const { data: coaches } = await supabase.from("profiles").select("id, full_name, email").in("id", ids);
      const ordered = (coaches || []).sort((a, b) => a.id === profile?.coach_id ? -1 : b.id === profile?.coach_id ? 1 : (a.full_name || "").localeCompare(b.full_name || ""));
      setAvailableCoaches(ordered);
      if (profile?.coach_id && ids.includes(profile.coach_id)) setSelectedCoachIds([profile.coach_id]);
    }
    loadCoaches().catch((error) => console.error("Erreur de chargement des coachs :", error));
  }, []);

  // Ajouter dynamiquement un champ d'exercice
  const addExerciseField = () => {
    setExercises([
      ...exercises,
      { name: "", sets: 4, reps: "10-12", target_weight: "20kg", coach_comment: "", superset_group: null }
    ]);
  };

  const addSupersetExercise = (index) => {
    const group = exercises[index].superset_group || `superset-${Date.now()}-${Math.random()}`;
    const updated = [...exercises];
    updated[index] = { ...updated[index], superset_group: group };
    const lastIndex = updated.reduce((last, exercise, current) => exercise.superset_group === group ? current : last, index);
    updated.splice(lastIndex + 1, 0, { name: "", sets: 4, reps: "10-12", target_weight: "20kg", coach_comment: "", superset_group: group });
    setExercises(updated);
  };

  // Supprimer un champ d'exercice de la liste
  const removeExerciseField = (index) => {
    const updated = exercises.filter((_, i) => i !== index);
    const group = exercises[index].superset_group;
    if (group && updated.filter((exercise) => exercise.superset_group === group).length === 1) {
      updated.forEach((exercise) => { if (exercise.superset_group === group) exercise.superset_group = null; });
    }
    setExercises(updated);
  };

  const moveExerciseField = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= exercises.length) return;
    const updated = [...exercises];
    [updated[index], updated[target]] = [updated[target], updated[index]];
    setExercises(updated);
  };

  // Sauvegarde de la séance personnelle de l'élève
  const handleCreatePersonalWorkout = async (e) => {
    e.preventDefault();
    if (!title.trim()) return alert("Le titre de la séance est obligatoire.");

    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return (window.location.href = "/login");

      // 1. Enregistrer le programme avec user_id (séance perso)
      const { data: progData, error: progErr } = await supabase
        .from("programs")
        .insert([{
          title,
          coach_note: coachNote,
          scheduled_at: sessionDate ? new Date(`${sessionDate}T12:00:00`).toISOString() : null,
          user_id: user.id, // Marque la séance comme appartenant à l'élève
          visible_coach_ids: selectedCoachIds,
        }])
        .select()
        .single();

      if (progErr) throw progErr;

      // 2. Insérer les exercices associés
      let nextOrderIndex = 0;
      const orderByGroup = new Map();
      const exToInsert = exercises
        .filter((ex) => ex.name.trim() !== "")
        .map((ex, idx) => {
          let order_index;
          if (ex.superset_group) {
            if (!orderByGroup.has(ex.superset_group)) orderByGroup.set(ex.superset_group, nextOrderIndex++);
            order_index = orderByGroup.get(ex.superset_group);
          } else order_index = nextOrderIndex++;
          const isSpecial = isOpenFormatExercise(ex.name);
          return {
          program_id: progData.id,
          name: ex.name,
          sets: isSpecial ? 1 : parseInt(ex.sets) || 3,
          reps: ex.reps,
          target_weight: isSpecial ? null : ex.target_weight,
          coach_comment: ex.coach_comment?.trim() || null,
          order_index
        }; });

      if (exToInsert.length > 0) {
        const { error: exErr } = await supabase.from("exercises").insert(exToInsert);
        if (exErr) throw exErr;
      }

      alert("Séance personnelle créée avec succès ! 💪");
      window.location.href = "/client";
    } catch (err) {
      alert("Erreur lors de la création : " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans p-4 sm:p-6 max-w-2xl mx-auto pb-24">
      {/* Bouton de retour */}
      <Link href="/client" className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-amber-400 mb-6">
        <ArrowLeft className="w-4 h-4" />
        <span>Retour à mes séances</span>
      </Link>

      <div className="mb-6">
        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 bg-amber-400/10 px-2.5 py-1 rounded-full border border-amber-400/20">
          Espace Élève
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-white mt-2">Créer ma séance libre</h1>
      </div>

      <form onSubmit={handleCreatePersonalWorkout} className="space-y-6">
        {/* Infos principales */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-400 mb-1">Titre de la séance *</label>
            <input
              type="text"
              placeholder="Ex: Leg Day personnel, Haut du corps..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:border-amber-400"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-400 mb-1">Notes / Objectifs personnels</label>
            <textarea
              rows={2}
              placeholder="Ex: Essayer d'augmenter le poids sur les squats..."
              value={coachNote}
              onChange={(e) => setCoachNote(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white resize-none focus:outline-none focus:border-amber-400"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase text-slate-400">Date de la séance</label>
            <DatePickerField id="free-session-date" label="Date de la séance" value={sessionDate} onChange={setSessionDate} placeholder="Choisir une date" />
            <p className="mt-1.5 text-[11px] text-slate-500">La date du jour est proposée par défaut. Modifie-la si tu saisis une séance après l’avoir réalisée.</p>
          </div>
        </div>

        {/* Liste des exercices */}
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <Dumbbell className="w-4 h-4 text-amber-400" />
              <span>Exercices</span>
            </h2>
          </div>

          <div className="flex flex-wrap gap-3">
          {exercises.map((ex, idx) => {
            const exerciseFormat = getExerciseFormat(ex.name);
            const isSpecial = exerciseFormat !== "standard";
            return (
            <div key={idx} className={`bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 shadow-lg relative ${ex.superset_group ? "w-[calc(50%-0.375rem)] min-w-0" : "w-full"}`}>
              <div className="flex justify-between items-center">
                <span className="text-xs font-black text-amber-400 uppercase">{ex.superset_group ? "Superset · " : "Exercice · "}{idx + 1}</span>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => moveExerciseField(idx, -1)} disabled={idx === 0} aria-label="Monter ce bloc" title="Monter ce bloc" className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:border-amber-400/50 hover:text-amber-300 disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button type="button" onClick={() => moveExerciseField(idx, 1)} disabled={idx === exercises.length - 1} aria-label="Descendre ce bloc" title="Descendre ce bloc" className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:border-amber-400/50 hover:text-amber-300 disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                  <button type="button" onClick={() => addSupersetExercise(idx)} aria-label="Ajouter un exercice au superset" title="Ajouter un exercice au superset" className="rounded-full border border-amber-400/30 p-1.5 text-amber-300 hover:bg-amber-400/10"><Plus className="h-3.5 w-3.5" /></button>
                {exercises.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeExerciseField(idx)}
                    className="text-slate-500 hover:text-rose-400 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                </div>
              </div>

              <input
                type="text"
                placeholder="Nom de l'exercice (ex: Squat barre)"
                value={ex.name}
                onChange={(e) => {
                  const updated = [...exercises];
                  updated[idx].name = e.target.value;
                  setExercises(updated);
                }}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:border-amber-400"
                required
              />

              <div className="grid grid-cols-2 gap-2">
                {!isSpecial && <div>
                  <label className="block text-[9px] uppercase text-slate-400 mb-1">Séries</label>
                  <input
                    type="number"
                    value={ex.sets}
                    onChange={(e) => {
                      const updated = [...exercises];
                      updated[idx].sets = e.target.value;
                      setExercises(updated);
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-1.5 px-2 text-xs text-white"
                  />
                </div>}
                <div className={isSpecial ? "col-span-2" : ""}>
                  <label className="block text-[9px] uppercase text-slate-400 mb-1">{exerciseFormat === "wod" ? "Contenu du WOD" : exerciseFormat === "warmup" ? "Détails de l’échauffement" : "Répétitions"}</label>
                  {isSpecial ? <textarea rows={3} placeholder={exerciseFormat === "wod" ? "Décrivez le format et le contenu du WOD" : "Décrivez l’échauffement"} value={ex.reps} onChange={(e) => { const updated = [...exercises]; updated[idx].reps = e.target.value; setExercises(updated); }} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-1.5 px-2 text-xs text-white resize-y" /> : <input
                    type="text" value={ex.reps}
                    onChange={(e) => {
                      const updated = [...exercises];
                      updated[idx].reps = e.target.value;
                      setExercises(updated);
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-1.5 px-2 text-xs text-white"
                  />}
                </div>
                {!isSpecial && <div>
                  <label className="block text-[9px] uppercase text-slate-400 mb-1">Charge cible</label>
                  <input
                    type="text"
                    value={ex.target_weight}
                    onChange={(e) => {
                      const updated = [...exercises];
                      updated[idx].target_weight = e.target.value;
                      setExercises(updated);
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-1.5 px-2 text-xs text-white"
                  />
                </div>}
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1 text-[9px] uppercase text-slate-400"><MessageSquare className="h-3 w-3 text-amber-400" />Note</label>
                <textarea rows={2} placeholder="Note personnelle sur cet exercice" value={ex.coach_comment || ""} onChange={(e) => { const updated = [...exercises]; updated[idx].coach_comment = e.target.value; setExercises(updated); }} className="w-full resize-y rounded-xl border border-slate-800 bg-slate-950 px-2 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400" />
              </div>
            </div>
          ); })}
          </div>

          <button
            type="button"
            onClick={addExerciseField}
            className="w-full py-3 bg-slate-900 hover:bg-slate-800 border border-dashed border-slate-700 text-slate-300 font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all"
          >
            <Plus className="w-4 h-4 text-amber-400" /> Ajouter un autre exercice
          </button>
        </div>

        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-3" aria-labelledby="free-session-coaches-title">
          <div>
            <h2 id="free-session-coaches-title" className="text-xs font-bold uppercase tracking-wide text-slate-300">Qui peut voir cette séance ?</h2>
            <p className="mt-1 text-[11px] text-slate-500">Le coach principal est sélectionné par défaut. Tu peux choisir plusieurs coachs ou n’en sélectionner aucun.</p>
          </div>
          {availableCoaches.length ? availableCoaches.map((coach) => (
            <label key={coach.id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2.5 text-xs text-slate-200">
              <input type="checkbox" checked={selectedCoachIds.includes(coach.id)} onChange={() => setSelectedCoachIds((current) => current.includes(coach.id) ? current.filter((id) => id !== coach.id) : [...current, coach.id])} className="h-4 w-4 accent-amber-400" />
              <span>{coach.full_name || coach.email || "Coach"}{coach.id === primaryCoachId && <span className="ml-1 text-slate-500">(principal)</span>}</span>
            </label>
          )) : <p className="text-xs text-slate-500">Aucun coach associé à ton compte pour le moment.</p>}
        </section>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm rounded-2xl shadow-xl flex items-center justify-center gap-2 transition-all"
        >
          <span>{loading ? "ENREGISTREMENT..." : "ENREGISTRER MA SÉANCE"}</span>
        </button>
      </form>
    </div>
  );
}
