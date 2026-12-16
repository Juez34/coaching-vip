"use client";
import React, { useState, useEffect, useLayoutEffect, useRef, Suspense } from "react";
import { supabase } from "../../../../../lib/supabase";
import { ArrowLeft, ArrowUp, ArrowDown, Loader2, Plus, Trash2, Dumbbell, Save, AlertCircle } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { localDateInputValue } from "../../../../../lib/sessionCalendar";
import DatePickerField from "../../../../../components/DatePickerField";
import MovementPicker from "../../../../../components/MovementPicker";
import ExerciseVideoLinksEditor from "../../../../../components/ExerciseVideoLinksEditor";
import { normalizeExerciseVideoLinks } from "../../../../../lib/exerciseVideoLinks";
import { findPersonalRecord, getPersonalRecord, hasPersonalRecord, PERSONAL_RECORD_EXERCISES } from "../../../../../lib/personalRecords";
import { getExerciseFormat, isOpenFormatExercise, parseTabataDetails, serializeTabataDetails } from "../../../../../lib/exerciseFormat";
import { useLocalDraft } from "../../../../../lib/useLocalDraft";

function EditProgramForm() {
  const { id: programId } = useParams();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [loadedProgramId, setLoadedProgramId] = useState(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  savingRef.current = saving;
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const hasUnsavedChangesRef = useRef(false);
  const markUnsavedChanges = () => {
    hasUnsavedChangesRef.current = true;
    setHasUnsavedChanges(true);
  };
  const guardHistoryEntryRef = useRef(false);
  const editUrlRef = useRef(null);
  const [isLocked, setIsLocked] = useState(false);
  const [isStudentCreated, setIsStudentCreated] = useState(false);
  const [title, setTitle] = useState("");
  const [scheduledDate, setScheduledDate] = useState("");
  const [studentId, setStudentId] = useState(null);
  const [clientId, setClientId] = useState(null);
  const studentDashboardPathRef = useRef("/coach");
  studentDashboardPathRef.current = studentId || clientId
    ? `/coach/students/${encodeURIComponent(clientId || studentId)}`
    : "/coach";
  const [students, setStudents] = useState([]);
  const [studentRecords, setStudentRecords] = useState({});
  const [trackedMovements, setTrackedMovements] = useState([]);
  const [exercises, setExercises] = useState([]);

  const clearDraft = useLocalDraft({
    scope: "coach-edit:" + programId,
    enabled: Boolean(programId && loadedProgramId === programId && !isLocked),
    persist: hasUnsavedChanges,
    value: { title, scheduledDate, studentId, clientId, exercises },
    restore: (saved) => {
      if (typeof saved.title === "string") setTitle(saved.title);
      if (typeof saved.scheduledDate === "string") setScheduledDate(saved.scheduledDate);
      if (typeof saved.studentId === "string" || saved.studentId === null) setStudentId(saved.studentId);
      if (typeof saved.clientId === "string" || saved.clientId === null) setClientId(saved.clientId);
      if (Array.isArray(saved.exercises) && saved.exercises.length) setExercises(saved.exercises);
      markUnsavedChanges();
    }
  });

  useLayoutEffect(() => {
    if (loading || isLocked) return undefined;
    editUrlRef.current = window.location.href;
    const navigation = window.navigation;
    const supportsNavigateEvent = Boolean(navigation?.addEventListener);
    if (!supportsNavigateEvent && !guardHistoryEntryRef.current) {
      // Fallback for browsers without the Navigation API.
      window.history.pushState(
        { ...(window.history.state || {}), __coachingVipEditGuard: true },
        "",
        editUrlRef.current
      );
      guardHistoryEntryRef.current = true;
    }
    const warnBeforeUnload = (event) => {
      if (!hasUnsavedChangesRef.current || savingRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    const warnBeforeBack = (event) => {
      if (supportsNavigateEvent) {
        if (event.navigationType !== "traverse" || !event.canIntercept) return;
        if (!hasUnsavedChangesRef.current && !savingRef.current) return;
        event.preventDefault();
      } else {
        if (!guardHistoryEntryRef.current) return;
        event.stopImmediatePropagation();
        window.history.pushState(
          { ...(window.history.state || {}), __coachingVipEditGuard: true },
          "",
          editUrlRef.current
        );
        guardHistoryEntryRef.current = true;
      }

      if (savingRef.current) return;
      if (
        hasUnsavedChangesRef.current &&
        !window.confirm("Des modifications ne sont pas enregistrées. Quitter cette page et les perdre ?")
      ) return;

      hasUnsavedChangesRef.current = false;
      setHasUnsavedChanges(false);
      clearDraft();
      router.replace(studentDashboardPathRef.current);
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    if (supportsNavigateEvent) {
      navigation.addEventListener("navigate", warnBeforeBack);
    } else {
      window.addEventListener("popstate", warnBeforeBack, true);
    }
    return () => {
      window.removeEventListener("beforeunload", warnBeforeUnload);
      if (supportsNavigateEvent) {
        navigation.removeEventListener("navigate", warnBeforeBack);
      } else {
        window.removeEventListener("popstate", warnBeforeBack, true);
      }
    };
  }, [loading, isLocked, router, clearDraft]);

  async function fetchProgramData() {
    try {
      setLoading(true);

      // 1. Vérifier si une séance enregistrée (workout_log) existe déjà pour ce programme
      const { data: logs, error: logErr } = await supabase
        .from("workout_logs")
        .select("id")
        .eq("program_id", programId);

      if (logErr) throw logErr;

      if (logs && logs.length > 0) {
        setIsLocked(true);
      }

      // 2. Récupérer le programme et ses exercices
      const { data: program, error: programErr } = await supabase
        .from("programs")
        .select("*, exercises(*)")
        .eq("id", programId)
        .single();

      if (programErr) throw programErr;

      setTitle(program.title);
      setScheduledDate(localDateInputValue(program.scheduled_at));
      setStudentId(program.student_id || program.user_id || null);
      setIsStudentCreated(Boolean(program.user_id));
      setClientId(program.coach_client_id || null);

      const { data: { user } } = await supabase.auth.getUser();
      const { data: coachSettings } = await supabase.from("profiles").select("tracked_movements").eq("id", user.id).maybeSingle();
      setTrackedMovements(coachSettings?.tracked_movements || []);
      const { data: assignments } = await supabase.from("student_coaches").select("student_id").eq("coach_id", user.id);
      const studentIds = (assignments || []).map((assignment) => assignment.student_id);
      const [{ data: profiles, error: profilesError }, { data: offline, error: offlineError }] = await Promise.all([
        studentIds.length ? supabase.from("profiles").select("id, full_name, email, personal_records").in("id", studentIds).order("full_name", { ascending: true }) : Promise.resolve({ data: [], error: null }),
        supabase.from("coach_clients").select("id, full_name, email, linked_user_id").eq("coach_id", user.id).order("full_name", { ascending: true }),
      ]);
      if (profilesError) throw profilesError;
      if (offlineError) throw offlineError;
      setStudents([...(profiles || []).map((student) => ({ ...student, choiceType: "account" })), ...(offline || []).map((student) => ({ ...student, choiceType: "offline" }))]);
      setStudentRecords(profiles?.find((profile) => profile.id === (program.student_id || program.user_id))?.personal_records || {});

      // Tri des exercices par order_index ou id
      const sortedExercises = (program.exercises || []).sort(
        (a, b) => (a.order_index ?? a.id) - (b.order_index ?? b.id)
      );
      const orderCounts = sortedExercises.reduce((counts, exercise) => ({ ...counts, [exercise.order_index]: (counts[exercise.order_index] || 0) + 1 }), {});

      setExercises(
        sortedExercises.length > 0
          ? sortedExercises.map((ex) => ({
              id: ex.id,
              name: ex.name,
              sets: ex.sets,
              reps: ex.reps,
              target_weight: ex.target_weight || "",
              coach_comment: ex.coach_comment || "",
              video_links: Array.isArray(ex.video_links) ? ex.video_links : [],
              superset_group: orderCounts[ex.order_index] > 1 ? `group-${ex.order_index}` : null,
            }))
          : [{ name: "", sets: "3", reps: "10", target_weight: "", coach_comment: "" }]
      );
      setLoadedProgramId(programId);
    } catch (err) {
      console.error("Erreur de chargement du programme :", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (programId) queueMicrotask(fetchProgramData);
  }, [programId]);

  const handleAddExercise = () => {
    setExercises([...exercises, { name: "", sets: "3", reps: "10", target_weight: "", coach_comment: "", video_links: [], superset_group: null }]);
  };

  const handleAddSupersetExercise = (index) => {
    const group = exercises[index].superset_group || `superset-${Date.now()}-${Math.random()}`;
    const updated = [...exercises];
    updated[index] = { ...updated[index], superset_group: group };
    const lastIndex = updated.reduce((last, exercise, current) => exercise.superset_group === group ? current : last, index);
    updated.splice(lastIndex + 1, 0, { name: "", sets: "3", reps: "10", target_weight: "", coach_comment: "", video_links: [], superset_group: group });
    setExercises(updated);
  };

  const handleRemoveExercise = (index) => {
    const next = exercises.filter((_, i) => i !== index);
    const group = exercises[index].superset_group;
    if (group && next.filter((exercise) => exercise.superset_group === group).length === 1) {
      next.forEach((exercise) => { if (exercise.superset_group === group) exercise.superset_group = null; });
    }
    setExercises(next);
  };

  const handleMoveExercise = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= exercises.length) return;
    const updated = [...exercises];
    [updated[index], updated[target]] = [updated[target], updated[index]];
    setExercises(updated);
  };

  const handleStudentChange = (nextStudentId) => {
    const isOffline = nextStudentId.startsWith("offline:");
    const id = nextStudentId.replace(/^(offline|account):/, "");
    const selectedChoice = students.find((student) => student.id === id);
    setStudentId(isOffline ? (selectedChoice?.linked_user_id || null) : id);
    setClientId(isOffline ? id : null);
    setStudentRecords(students.find((student) => student.id === id)?.personal_records || {});
  };

  const handleExerciseChange = (index, field, value) => {
    const updated = [...exercises];
    const group = updated[index]?.superset_group;
    if (field === "sets" && group) {
      updated.forEach((exercise) => { if (exercise.superset_group === group) exercise.sets = value; });
    } else {
      updated[index][field] = value;
    }
    setExercises(updated);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isLocked) {
      alert("Cette séance a déjà été réalisée par l'élève et ne peut plus être modifiée.");
      return;
    }

    if (!title.trim()) {
      alert("Veuillez donner un titre au programme.");
      return;
    }

    try {
      setSaving(true);

      // 1. Mise à jour du titre du programme
      const updateValues = {
        title: title.trim(),
        scheduled_at: scheduledDate ? new Date(`${scheduledDate}T12:00:00`).toISOString() : null,
      };
      if (!isStudentCreated) {
        updateValues.student_id = studentId || null;
        updateValues.coach_client_id = clientId || null;
      }
      const { error: updateErr } = await supabase
        .from("programs")
        .update(updateValues)
        .eq("id", programId);

      if (updateErr) throw updateErr;

      // 2. Re-synchronisation des exercices : suppression puis ré-insertion
      const { error: deleteErr } = await supabase
        .from("exercises")
        .delete()
        .eq("program_id", programId);

      if (deleteErr) throw deleteErr;

      const validExercises = exercises.filter((ex) => ex.name.trim() !== "");
      if (validExercises.length > 0) {
        let nextOrderIndex = 0;
        const orderByGroup = new Map();
        const setCountByGroup = new Map();
        validExercises.forEach((ex) => { if (ex.superset_group && !setCountByGroup.has(ex.superset_group)) setCountByGroup.set(ex.superset_group, ex.sets); });
        const exercisesToInsert = validExercises.map((ex, idx) => {
          let order_index;
          if (ex.superset_group) {
            if (!orderByGroup.has(ex.superset_group)) orderByGroup.set(ex.superset_group, nextOrderIndex++);
            order_index = orderByGroup.get(ex.superset_group);
          } else order_index = nextOrderIndex++;
          const exerciseFormat = getExerciseFormat(ex.name);
          const isSpecial = exerciseFormat !== "standard";
          return {
          program_id: programId,
          name: ex.name.trim(),
          sets: exerciseFormat === "tabata" ? String(ex.sets || "8") : isSpecial ? "1" : (ex.superset_group ? setCountByGroup.get(ex.superset_group) : ex.sets) ? String(ex.superset_group ? setCountByGroup.get(ex.superset_group) : ex.sets) : "3",
          reps: ex.reps ? String(ex.reps) : "10",
          target_weight: isSpecial ? null : ex.target_weight ? String(ex.target_weight) : null,
          coach_comment: ex.coach_comment?.trim() || null,
          video_links: normalizeExerciseVideoLinks(ex.video_links),
          order_index,
        }; });

        const { error: insertErr } = await supabase
          .from("exercises")
          .insert(exercisesToInsert);

        if (insertErr) throw insertErr;
      }

      hasUnsavedChangesRef.current = false;
      setHasUnsavedChanges(false);
      clearDraft();
      router.refresh();
      router.push(`/coach/students/${clientId || studentId}`);
    } catch (err) {
      console.error("Erreur lors de la modification :", err);
      alert(`Erreur : ${err.message || "Modification impossible"}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans p-4 sm:p-6 max-w-3xl mx-auto pb-24">
      <Link
        href={clientId || studentId ? `/coach/students/${clientId || studentId}` : "/coach"}
        onClick={(event) => { if (hasUnsavedChanges && !saving && !window.confirm("Des modifications ne sont pas enregistrées. Quitter cette page et les perdre ?")) event.preventDefault(); }}
        className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-amber-400 mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Retour au dossier élève</span>
      </Link>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl mb-6 space-y-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 bg-amber-400/10 px-2.5 py-1 rounded-full border border-amber-400/25">
          Édition
        </span>
        <h1 className="text-2xl font-black text-white mt-1">Modifier la séance</h1>
      </div>

      {isLocked ? (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-6 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-amber-400 mx-auto" />
          <h2 className="text-base font-bold text-white">Séance déjà effectuée</h2>
          <p className="text-xs text-slate-400">
            L&apos;élève a déjà réalisé cet entraînement et soumis son bilan. La modification est verrouillée.
          </p>
          <Link
            href={clientId || studentId ? `/coach/students/${clientId || studentId}` : "/coach"}
            className="inline-block bg-slate-900 border border-slate-800 text-xs font-bold px-4 py-2 rounded-xl text-slate-300 hover:text-white"
          >
            Retourner au dossier
          </Link>
        </div>
      ) : (
      <form onSubmit={handleSubmit} onInputCapture={markUnsavedChanges} onChangeCapture={markUnsavedChanges} onClickCapture={(event) => { if (event.target.closest('button[type="button"]')) markUnsavedChanges(); }} className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            {isStudentCreated ? (
              <div className="rounded-xl border border-violet-400/25 bg-violet-400/5 px-3.5 py-3 text-xs text-violet-100">
                Séance libre créée par l&apos;élève{students.find((item) => item.id === (studentId || ""))?.full_name ? ` · ${students.find((item) => item.id === (studentId || ""))?.full_name}` : ""}. Le coach peut modifier son contenu et sa date tant qu&apos;elle n&apos;est pas réalisée.
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Attribuer à l&apos;élève</label>
                <select value={clientId ? `offline:${clientId}` : studentId ? `account:${studentId}` : ""} onChange={(e) => handleStudentChange(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400">
                  {students.map((student) => <option key={`${student.choiceType}:${student.id}`} value={`${student.choiceType}:${student.id}`}>{student.full_name || student.email}{student.choiceType === "offline" ? " · sans compte" : ""}</option>)}
                </select>
              </div>
            )}
            {PERSONAL_RECORD_EXERCISES.some(({ key }) => hasPersonalRecord(getPersonalRecord(studentRecords, key))) && (
              <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-3" aria-label="Records personnels de l’élève">
                <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-amber-300">Records personnels de l’élève</p>
                <div className="flex flex-wrap gap-1.5">
                  {PERSONAL_RECORD_EXERCISES.filter(({ key }) => hasPersonalRecord(getPersonalRecord(studentRecords, key))).map((lift) => {
                    const record = getPersonalRecord(studentRecords, lift.key);
                    return <span key={lift.key} className="rounded-lg border border-slate-800 bg-slate-950/70 px-2 py-1 text-[10px] text-slate-200"><strong>{lift.label}</strong>{record.weight && ` · ${record.weight} kg`}{record.reps && ` × ${record.reps} reps`}</span>;
                  })}
                </div>
              </div>
            )}
            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 mb-2">
                Titre du programme / Séance
              </label>
              <input
                type="text"
                placeholder="Ex: Leg Day Intense..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <p className="block text-xs font-bold uppercase text-slate-400 mb-2">
                Date prévue <span className="font-normal normal-case text-slate-500">(facultatif)</span>
              </p>
              <DatePickerField
                id="scheduled-at"
                label="Date prévue"
                value={scheduledDate}
                onChange={setScheduledDate}
                placeholder="Choisir une date"
              />
              <p className="mt-1.5 text-[11px] text-slate-500">La séance apparaîtra dans l’agenda à cette date.</p>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-xs font-bold uppercase text-slate-400 flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-amber-400" />
                <span>Exercices du programme</span>
              </h2>

              <button
                type="button"
                onClick={handleAddExercise}
                className="text-xs font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ajouter un exercice</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-3">
              {exercises.map((ex, index) => {
                const exerciseFormat = getExerciseFormat(ex.name);
                const isSpecial = exerciseFormat !== "standard";
                const isTabata = exerciseFormat === "tabata";
                return (
                <div
                  key={index}
                  className={`p-4 rounded-xl border space-y-3 relative ${ex.superset_group ? "border-violet-400/50 bg-violet-500/10" : exerciseFormat === "warmup" ? "border-cyan-400/40 bg-cyan-500/10" : exerciseFormat === "wod" ? "border-orange-400/40 bg-orange-500/10" : exerciseFormat === "tabata" ? "border-fuchsia-400/40 bg-fuchsia-500/10" : "border-blue-400/35 bg-blue-950/25"} ${ex.superset_group ? "w-[calc(50%-0.375rem)] min-w-0" : "w-full"}`}
                >
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] font-bold uppercase text-slate-500">{ex.superset_group ? "Superset · " : "Exercice · "}{index + 1}</span>
                    <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => handleMoveExercise(index, -1)} disabled={index === 0} aria-label="Monter ce bloc" title="Monter ce bloc" className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:border-amber-400/50 hover:text-amber-300 disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => handleMoveExercise(index, 1)} disabled={index === exercises.length - 1} aria-label="Descendre ce bloc" title="Descendre ce bloc" className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:border-amber-400/50 hover:text-amber-300 disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => handleAddSupersetExercise(index)} aria-label="Ajouter un exercice au superset" title="Ajouter un exercice au superset" className="rounded-full border border-amber-400/30 p-1.5 text-amber-300 hover:bg-amber-400/10"><Plus className="h-3.5 w-3.5" /></button>
                    {exercises.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveExercise(index)}
                        className="text-slate-500 hover:text-red-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-1">
                      <MovementPicker
                        value={ex.name}
                        movements={trackedMovements}
                        placeholder="Nom de l'exercice"
                        onChange={(value) => handleExerciseChange(index, "name", value)}
                        required
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-xs text-white placeholder-slate-600"
                      />
                    </div>
                    {!isSpecial && <div className="sm:col-span-3">
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Poids cible (kg) - Optionnel</label>
                      <input type="text" placeholder="Ex: 60" value={ex.target_weight || ""} onChange={(e) => handleExerciseChange(index, "target_weight", e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-xs text-white focus:outline-none focus:border-amber-400" />
                      {findPersonalRecord(ex.name, studentRecords)?.weight && <button type="button" onClick={() => handleExerciseChange(index, "target_weight", String(findPersonalRecord(ex.name, studentRecords).weight))} className="mt-1.5 text-[10px] font-bold text-amber-300">Utiliser le record ({findPersonalRecord(ex.name, studentRecords).weight} kg)</button>}
                    </div>}
                    <div className="sm:col-span-3"><ExerciseVideoLinksEditor links={ex.video_links || []} onChange={(links) => handleExerciseChange(index, "video_links", links)} /></div>
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Consignes / Commentaires du coach</label>
                      <textarea rows={3} placeholder="Ex: Tempo 3-0-1, bien contrôler la descente." value={ex.coach_comment || ""} onChange={(e) => handleExerciseChange(index, "coach_comment", e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-xs text-white resize-y focus:outline-none focus:border-amber-400" />
                    </div>
                    <div>
                      {isTabata ? <label className="block text-[9px] font-bold uppercase text-fuchsia-200">Nombre de tours<input type="number" min="1" value={ex.sets} onChange={(e) => handleExerciseChange(index, "sets", e.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 p-2 text-xs text-white" /></label> : !isSpecial && <input
                        type="number"
                        placeholder="Séries"
                        min="1"
                        value={ex.sets}
                        onChange={(e) =>
                          handleExerciseChange(index, "sets", e.target.value)
                        }
                        required
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-400"
                      />}
                    </div>
                    <div className={isSpecial ? "sm:col-span-3" : ""}>
                      {isTabata ? <div className="space-y-2 rounded-xl border border-fuchsia-300/20 bg-fuchsia-950/20 p-3"><p className="text-[9px] font-black uppercase tracking-wide text-fuchsia-200">Paramètres Tabata</p><div className="grid grid-cols-2 gap-2"><label className="text-[9px] uppercase text-slate-400">Travail (sec)<input type="number" min="1" value={parseTabataDetails(ex.reps).work} onChange={(e) => handleExerciseChange(index, "reps", serializeTabataDetails({...parseTabataDetails(ex.reps), work:e.target.value}))} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 p-2 text-xs text-white" /></label><label className="text-[9px] uppercase text-slate-400">Repos (sec)<input type="number" min="0" value={parseTabataDetails(ex.reps).rest} onChange={(e) => handleExerciseChange(index, "reps", serializeTabataDetails({...parseTabataDetails(ex.reps), rest:e.target.value}))} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 p-2 text-xs text-white" /></label></div><label className="block text-[9px] uppercase text-slate-400">Description<textarea rows={2} value={parseTabataDetails(ex.reps).description} onChange={(e) => handleExerciseChange(index, "reps", serializeTabataDetails({...parseTabataDetails(ex.reps), description:e.target.value}))} placeholder="Décrire les exercices à réaliser" className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 p-2 text-xs text-white" /></label></div> : isSpecial ? <>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">{exerciseFormat === "wod" ? "Contenu du WOD" : "Détails de l’échauffement"}</label>
                        <textarea rows={3} placeholder={exerciseFormat === "wod" ? "Contenu du WOD" : "Décrivez l’échauffement"} value={ex.reps} onChange={(e) => handleExerciseChange(index, "reps", e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-xs text-white resize-y focus:outline-none focus:border-amber-400" />
                      </> : <input
                        type="text"
                        placeholder="Répétitions"
                        value={ex.reps}
                        onChange={(e) =>
                          handleExerciseChange(index, "reps", e.target.value)
                        }
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-400"
                      />}
                    </div>
                  </div>
                </div>
                );
              })}
              <button type="button" onClick={handleAddExercise} className="w-full text-xs font-bold text-amber-400 hover:text-amber-300 bg-amber-400/10 px-3 py-2.5 rounded-xl border border-amber-400/20 flex items-center justify-center gap-2"><Plus className="w-4 h-4" />Ajouter un nouvel exercice</button>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black py-4 rounded-2xl flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <Save className="w-5 h-5" />
                <span>Enregistrer les modifications</span>
              </>
            )}
          </button>
        </form>
      )}
    </div>
  );
}

export default function EditProgramPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
        </div>
      }
    >
      <EditProgramForm />
    </Suspense>
  );
}
