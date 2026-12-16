"use client";
import React, { useEffect, useRef, useState } from "react";
import { supabase } from "../../../lib/supabase";
import { Plus, ArrowLeft, ArrowUp, ArrowDown, Loader2, Dumbbell, Trash2, MessageSquare } from "lucide-react";
import Link from "next/link";
import DatePickerField from "../../../components/DatePickerField";
import { localDateKey, localDateInputValue } from "../../../lib/sessionCalendar";
import { getExerciseFormat, isOpenFormatExercise, parseTabataDetails, serializeTabataDetails } from "../../../lib/exerciseFormat";
import { useLocalDraft } from "../../../lib/useLocalDraft";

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
  const [editId, setEditId] = useState(null);
  const [isLocked, setIsLocked] = useState(false);
  const [markAsCompleted, setMarkAsCompleted] = useState(false);
  const [loadingExisting, setLoadingExisting] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [draftSourceReady, setDraftSourceReady] = useState(false);
  const [coachesLoaded, setCoachesLoaded] = useState(false);
  const editUrlRef = useRef(null);

  const clearDraft = useLocalDraft({
    scope: "client-form:" + (editId || "new"),
    enabled: draftSourceReady && coachesLoaded && !isLocked,
    persist: hasUnsavedChanges,
    value: { title, coachNote, sessionDate, selectedCoachIds, exercises, markAsCompleted },
    restore: (saved) => {
      if (typeof saved.title === "string") setTitle(saved.title);
      if (typeof saved.coachNote === "string") setCoachNote(saved.coachNote);
      if (typeof saved.sessionDate === "string") setSessionDate(saved.sessionDate);
      if (Array.isArray(saved.selectedCoachIds)) setSelectedCoachIds(saved.selectedCoachIds);
      if (Array.isArray(saved.exercises) && saved.exercises.length) setExercises(saved.exercises);
      if (typeof saved.markAsCompleted === "boolean") setMarkAsCompleted(saved.markAsCompleted);
      setHasUnsavedChanges(true);
    }
  });

  useEffect(() => {
    setSessionDate(localDateKey(new Date()) || "");
    const id = new URLSearchParams(window.location.search).get("edit");
    if (id) setEditId(id);
    else setDraftSourceReady(true);
  }, []);

  useEffect(() => {
    if (!hasUnsavedChanges || loading) return undefined;
    editUrlRef.current = window.location.href;
    const warnBeforeUnload = (event) => { event.preventDefault(); event.returnValue = ""; };
    const warnBeforeBack = (event) => {
      if (!window.confirm("Tes modifications ne sont pas enregistrées. Quitter cette page et les perdre ?")) {
        event.stopImmediatePropagation();
        event.preventDefault();
        window.history.pushState({}, "", editUrlRef.current || window.location.href);
      } else {
        clearDraft();
      }
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    window.addEventListener("popstate", warnBeforeBack, true);
    return () => {
      window.removeEventListener("beforeunload", warnBeforeUnload);
      window.removeEventListener("popstate", warnBeforeBack, true);
    };
  }, [hasUnsavedChanges, loading, clearDraft]);

  useEffect(() => {
    if (!editId) return;
    let active = true;
    async function loadPersonalWorkout() {
      setLoadingExisting(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) { window.location.assign("/"); return; }
        const { data: program, error } = await supabase.from("programs").select("*, exercises(*)").eq("id", editId).eq("user_id", user.id).maybeSingle();
        if (error) throw error;
        if (!program) throw new Error("Cette séance libre ne vous appartient pas ou n’existe plus.");
        const { data: logs, error: logsError } = await supabase.from("workout_logs").select("id").eq("program_id", editId).eq("user_id", user.id).order("created_at", { ascending: false }).limit(1);
        if (logsError) throw logsError;
        const source = [...(program.exercises || [])].sort((a, b) => (a.order_index ?? a.id) - (b.order_index ?? b.id));
        const counts = source.reduce((result, exercise) => ({ ...result, [exercise.order_index]: (result[exercise.order_index] || 0) + 1 }), {});
        if (!active) return;
        setTitle(program.title || "");
        setCoachNote(program.coach_note || "");
        setSessionDate(localDateInputValue(program.scheduled_at) || localDateKey(new Date()) || "");
        setSelectedCoachIds(program.visible_coach_ids || []);
        setExercises(source.length ? source.map((exercise) => ({ id: exercise.id, name: exercise.name || "", sets: Number(exercise.sets) || 4, reps: exercise.reps || "10-12", target_weight: exercise.target_weight || "", coach_comment: exercise.coach_comment || "", superset_group: counts[exercise.order_index] > 1 ? "group-" + exercise.order_index : null })) : [{ name: "", sets: 4, reps: "10-12", target_weight: "20kg", coach_comment: "", superset_group: null }]);
        const existingLog = logs?.[0]?.id || null;
        setIsLocked(Boolean(existingLog));
        setMarkAsCompleted(Boolean(existingLog));
        setDraftSourceReady(true);
      } catch (error) {
        alert(error.message || "Impossible de charger cette séance.");
        window.location.assign("/client");
      } finally {
        if (active) setLoadingExisting(false);
      }
    }
    loadPersonalWorkout();
    return () => { active = false; };
  }, [editId]);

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
      if (!new URLSearchParams(window.location.search).has("edit") && profile?.coach_id && ids.includes(profile.coach_id)) setSelectedCoachIds([profile.coach_id]);
    }
    loadCoaches().catch((error) => console.error("Erreur de chargement des coachs :", error)).finally(() => setCoachesLoaded(true));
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

  const handleExerciseFieldChange = (index, field, value) => {
    const updated = [...exercises];
    const group = updated[index]?.superset_group;
    if (field === "sets" && group) updated.forEach((exercise) => { if (exercise.superset_group === group) exercise.sets = value; });
    else updated[index][field] = value;
    setExercises(updated);
  };

  // Crée ou met à jour une séance personnelle, et peut l'enregistrer comme déjà réalisée.
  const handleCreatePersonalWorkout = async (e) => {
    e.preventDefault();
    if (editId && isLocked) return alert("Cette séance a déjà été réalisée et ne peut plus être modifiée.");
    const titleDate = sessionDate ? new Date(`${sessionDate}T12:00:00`) : new Date();
    const resolvedTitle = title.trim() || `Séance du ${titleDate.toLocaleDateString("fr-FR")}`;
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return (window.location.href = "/");
      if (editId) {
        const { data: latestLogs, error: latestLogsError } = await supabase.from("workout_logs").select("id").eq("program_id", editId).eq("user_id", user.id).limit(1);
        if (latestLogsError) throw latestLogsError;
        if (latestLogs?.length) { setIsLocked(true); alert("Cette séance a déjà été réalisée et ne peut plus être modifiée."); return; }
      }
      const programValues = {
        title: resolvedTitle, coach_note: coachNote.trim() || null,
        scheduled_at: sessionDate ? new Date(sessionDate + "T12:00:00").toISOString() : null,
        visible_coach_ids: selectedCoachIds,
      };
      let programId = editId;
      if (editId) {
        const { error } = await supabase.from("programs").update(programValues).eq("id", editId).eq("user_id", user.id);
        if (error) throw error;
        const { error: deleteError } = await supabase.from("exercises").delete().eq("program_id", editId);
        if (deleteError) throw deleteError;
      } else {
        const { data, error } = await supabase.from("programs").insert([{ ...programValues, user_id: user.id }]).select("id").single();
        if (error) throw error;
        programId = data.id;
      }
      let nextOrderIndex = 0;
      const orderByGroup = new Map();
      const setCountByGroup = new Map();
      exercises.forEach((exercise) => { if (exercise.superset_group && !setCountByGroup.has(exercise.superset_group)) setCountByGroup.set(exercise.superset_group, exercise.sets); });
      const exerciseRows = exercises.filter((exercise) => exercise.name.trim()).map((exercise) => {
        let order_index;
        if (exercise.superset_group) {
          if (!orderByGroup.has(exercise.superset_group)) orderByGroup.set(exercise.superset_group, nextOrderIndex++);
          order_index = orderByGroup.get(exercise.superset_group);
        } else order_index = nextOrderIndex++;
        const exerciseFormat = getExerciseFormat(exercise.name);
        const isSpecial = exerciseFormat !== "standard";
        return {
          program_id: programId, name: exercise.name.trim(),
          sets: exerciseFormat === "tabata" ? Number(exercise.sets) || 8 : isSpecial ? 1 : Number(exercise.superset_group ? setCountByGroup.get(exercise.superset_group) : exercise.sets) || 3,
          reps: exercise.reps || "10-12", target_weight: isSpecial ? null : exercise.target_weight || null,
          coach_comment: exercise.coach_comment?.trim() || null, order_index,
        };
      });
      let savedExercises = [];
      if (exerciseRows.length) {
        const { data, error } = await supabase.from("exercises").insert(exerciseRows).select("id,name,sets,reps,target_weight,order_index");
        if (error) throw error;
        savedExercises = data || [];
      }
      if (markAsCompleted) {
        const completedSets = {};
        const actualPerformances = savedExercises.map((exercise) => {
          const sets = Array.from({ length: Math.max(1, Number(exercise.sets) || 1) }, (_, index) => {
            completedSets[exercise.id + "-" + index] = true;
            return { set_index: index + 1, reps: exercise.reps || "-", weight: exercise.target_weight || null, completed: true };
          });
          return { exercise_id: exercise.id, name: exercise.name, comment: exercise.coach_comment || null, sets };
        });
        const { error } = await supabase.from("workout_logs").insert([{ program_id: programId, user_id: user.id, completed_at: sessionDate ? new Date(sessionDate + "T12:00:00").toISOString() : new Date().toISOString(), duration_seconds: 0, completed_sets: completedSets, actual_performances: actualPerformances, student_comment: coachNote.trim() || null, status: "completed" }]);
        if (error) throw error;
      }
      clearDraft();
      setHasUnsavedChanges(false);
      alert(editId ? "Séance libre modifiée." : markAsCompleted ? "Séance libre enregistrée comme réalisée." : "Séance personnelle créée avec succès ! 💪");
      window.location.href = "/client";
    } catch (err) {
      alert("Erreur lors de l'enregistrement : " + err.message);
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans p-4 sm:p-6 max-w-2xl mx-auto pb-24">
      {/* Bouton de retour */}
      <Link href="/client" onClick={(event) => { if (hasUnsavedChanges && !loading) { if (!window.confirm("Tes modifications ne sont pas enregistrées. Quitter cette page et les perdre ?")) event.preventDefault(); else clearDraft(); } }} className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-amber-400 mb-6">
        <ArrowLeft className="w-4 h-4" />
        <span>Retour à mes séances</span>
      </Link>

      <div className="mb-6">
        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 bg-amber-400/10 px-2.5 py-1 rounded-full border border-amber-400/20">
          Espace Élève
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-white mt-2">{editId ? "Modifier ma séance libre" : "Créer ma séance libre"}</h1>
        {isLocked && <div role="alert" className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-xs text-amber-100">Cette séance est déjà réalisée : elle est verrouillée et ne peut plus être modifiée. <Link href={`/client/history/${editId}`} className="ml-1 font-bold underline">Consulter le bilan</Link></div>}
      </div>

      <form onSubmit={handleCreatePersonalWorkout} onChangeCapture={() => setHasUnsavedChanges(true)} onClickCapture={(event) => { if (event.target.closest('button[type="button"]')) setHasUnsavedChanges(true); }} className="space-y-6">
        <fieldset disabled={isLocked || loadingExisting} className="space-y-6 disabled:opacity-60">
        {/* Infos principales */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-400 mb-1">Titre de la séance</label>
            <input
              type="text"
              placeholder="Ex: Leg Day personnel, Haut du corps..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:border-amber-400"
            />
            <p className="mt-1 text-[11px] text-slate-500">Si tu laisses ce champ vide, le titre sera rempli avec la date de la séance.</p>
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
          <label className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-300"><input type="checkbox" checked={markAsCompleted} onChange={(event) => setMarkAsCompleted(event.target.checked)} className="mt-0.5 accent-amber-400" /><span><strong className="text-white">Séance déjà réalisée</strong><span className="mt-1 block text-[11px] text-slate-500">À cocher pour enregistrer directement cette séance dans ton historique, sans lancer le chronomètre.</span></span></label>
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
            const isTabata = exerciseFormat === "tabata";
            return (
            <div key={idx} className={`rounded-2xl border p-4 space-y-3 shadow-lg relative ${ex.superset_group ? "border-violet-400/50 bg-violet-500/10" : exerciseFormat === "warmup" ? "border-cyan-400/40 bg-cyan-500/10" : exerciseFormat === "wod" ? "border-orange-400/40 bg-orange-500/10" : exerciseFormat === "tabata" ? "border-fuchsia-400/40 bg-fuchsia-500/10" : "border-blue-400/40 bg-blue-950/35"} ${ex.superset_group ? "w-[calc(50%-0.375rem)] min-w-0" : "w-full"}`}>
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
                {isTabata ? <div><label className="block text-[9px] uppercase text-fuchsia-200 mb-1">Nombre de tours</label><input type="number" min="1" value={ex.sets} onChange={(e) => handleExerciseFieldChange(idx, "sets", e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 py-1.5 px-2 text-xs text-white" /></div> : !isSpecial && <div>
                  <label className="block text-[9px] uppercase text-slate-400 mb-1">Séries</label>
                  <input
                    type="number"
                    value={ex.sets}
                    onChange={(e) => {
                      handleExerciseFieldChange(idx, "sets", e.target.value);
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-1.5 px-2 text-xs text-white"
                  />
                </div>}
                {isTabata ? <div className="col-span-2 space-y-2 rounded-xl border border-fuchsia-300/20 bg-fuchsia-950/20 p-3"><p className="text-[9px] font-black uppercase tracking-wide text-fuchsia-200">Paramètres Tabata</p><div className="grid grid-cols-2 gap-2"><label className="text-[9px] uppercase text-slate-400">Travail (sec)<input type="number" min="1" value={parseTabataDetails(ex.reps).work} onChange={(e) => handleExerciseFieldChange(idx, "reps", serializeTabataDetails({...parseTabataDetails(ex.reps), work:e.target.value}))} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-xs text-white" /></label><label className="text-[9px] uppercase text-slate-400">Repos (sec)<input type="number" min="0" value={parseTabataDetails(ex.reps).rest} onChange={(e) => handleExerciseFieldChange(idx, "reps", serializeTabataDetails({...parseTabataDetails(ex.reps), rest:e.target.value}))} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-xs text-white" /></label></div><label className="block text-[9px] uppercase text-slate-400">Description<textarea rows={2} value={parseTabataDetails(ex.reps).description} onChange={(e) => handleExerciseFieldChange(idx, "reps", serializeTabataDetails({...parseTabataDetails(ex.reps), description:e.target.value}))} placeholder="Décrire les exercices à réaliser" className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-xs text-white" /></label></div> : <div className={isSpecial ? "col-span-2" : ""}>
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
                </div>}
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
      </fieldset>
      </form>
    </div>
  );
}
