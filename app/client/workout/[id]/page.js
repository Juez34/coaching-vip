"use client";
import React, { useState, useEffect } from "react";
import { supabase } from "../../../../lib/supabase";
import { Check, ArrowLeft, Timer, Play, Loader2, ChevronRight, MessageSquare, Dumbbell } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { getExerciseFormat, isOpenFormatExercise, parseTabataDetails } from "../../../../lib/exerciseFormat";
import { normalizeExerciseVideoLinks } from "../../../../lib/exerciseVideoLinks";
import { sendPushNotificationSignal } from "../../../../lib/pushNotifications";
import { useLocalDraft } from "../../../../lib/useLocalDraft";
import { useScreenWakeLock } from "../../../../lib/useScreenWakeLock";

export default function WorkoutSessionPage() {
  // Récupération de l'ID du programme depuis l'URL dynamique
  const params = useParams();
  const programId = params?.id;

  // États principaux de la page
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [program, setProgram] = useState(null);
  const [exercises, setExercises] = useState([]);
  
  // États de l'exécution de la séance (Chrono et mode actif)
  const [isStarted, setIsStarted] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [timerBaseSeconds, setTimerBaseSeconds] = useState(0);
  const [timerStartedAt, setTimerStartedAt] = useState(null);
  const [timerStorageKey, setTimerStorageKey] = useState(null);
  const [loadedProgramId, setLoadedProgramId] = useState(null);

  // États pour stocker les performances, séries validées et commentaires de l'élève
  const [actualPerformances, setActualPerformances] = useState({});
  const [completedSets, setCompletedSets] = useState({});
  const [exerciseComments, setExerciseComments] = useState({});
  const [studentComment, setStudentComment] = useState("");

  const clearDraft = useLocalDraft({
    scope: "workout:" + programId,
    enabled: Boolean(programId && loadedProgramId === programId),
    persist: isStarted,
    value: { started: isStarted, actualPerformances, completedSets, exerciseComments, studentComment, timerBaseSeconds, isTimerRunning, timerStartedAt },
    restore: (saved) => {
      if (!saved.started) return;
      setIsStarted(true);
      if (saved.actualPerformances && typeof saved.actualPerformances === "object") {
        setActualPerformances((current) => Object.fromEntries(Object.entries(current).map(([key, initial]) => [
          key, saved.actualPerformances[key] && typeof saved.actualPerformances[key] === "object"
            ? { ...initial, ...saved.actualPerformances[key] } : initial
        ])));
      }
      if (saved.completedSets && typeof saved.completedSets === "object") {
        setCompletedSets(Object.fromEntries(Object.entries(saved.completedSets).filter(([key]) =>
          exercises.some((ex) => Array.from({ length: Number(ex.sets) || 0 }, (_, i) => ex.id + "-" + i).includes(key))
        )));
      }
      if (saved.exerciseComments && typeof saved.exerciseComments === "object") {
        setExerciseComments(Object.fromEntries(Object.entries(saved.exerciseComments).filter(([id]) => exercises.some((ex) => String(ex.id) === id))));
      }
      if (typeof saved.studentComment === "string") setStudentComment(saved.studentComment);
      const base = Number.isFinite(saved.timerBaseSeconds) ? saved.timerBaseSeconds : 0;
      const running = Boolean(saved.isTimerRunning && Number.isFinite(saved.timerStartedAt));
      setTimerBaseSeconds(base);
      setTimerStartedAt(running ? saved.timerStartedAt : null);
      setIsTimerRunning(running);
      setTimerSeconds(base + (running ? Math.max(0, Math.floor((Date.now() - saved.timerStartedAt) / 1000)) : 0));
    }
  });
  useScreenWakeLock(isStarted && loadedProgramId === programId);

  // Gestion du chronomètre de la séance
  useEffect(() => {
    if (!isTimerRunning || !timerStartedAt) return undefined;
    const updateElapsedTime = () => setTimerSeconds(timerBaseSeconds + Math.max(0, Math.floor((Date.now() - timerStartedAt) / 1000)));
    const interval = setInterval(updateElapsedTime, 1000);
    document.addEventListener("visibilitychange", updateElapsedTime);
    window.addEventListener("focus", updateElapsedTime);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", updateElapsedTime);
      window.removeEventListener("focus", updateElapsedTime);
    };
  }, [isTimerRunning, timerStartedAt, timerBaseSeconds]);

  // Fonction utilitaire pour formater le temps en MM:SS
  const formatTime = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  // Récupération du programme et de ses exercices depuis Supabase
  async function fetchWorkout(isActive) {
    try {
      setLoading(true);
      
      // 1. Charger les infos du programme
      const { data: prog, error: programError } = await supabase.from("programs").select("*").eq("id", programId).single();
      if (!isActive()) return;
      if (programError) throw programError;
      setProgram(prog);

      // 2. Charger les exercices associés triés par ordre
      const { data: exList, error: exercisesError } = await supabase.from("exercises").select("*").eq("program_id", programId).order("order_index", { ascending: true });
      if (!isActive()) return;
      if (exercisesError) throw exercisesError;
      setExercises(exList || []);

      const { data: { user } } = await supabase.auth.getUser();
      if (!isActive()) return;
      if (user) {
        const storageKey = `coaching-vip:workout-timer:${user.id}:${programId}`;
        setTimerStorageKey(storageKey);
        try {
          const savedTimer = JSON.parse(localStorage.getItem(storageKey) || "null");
          if (savedTimer && Number.isFinite(savedTimer.timerBaseSeconds)) {
            const restoredSeconds = savedTimer.timerBaseSeconds + (savedTimer.isTimerRunning && Number.isFinite(savedTimer.timerStartedAt)
              ? Math.max(0, Math.floor((Date.now() - savedTimer.timerStartedAt) / 1000))
              : 0);
            const resumedAt = savedTimer.isTimerRunning ? Date.now() : null;
            setIsStarted(true);
            setTimerBaseSeconds(restoredSeconds);
            setTimerSeconds(restoredSeconds);
            setIsTimerRunning(Boolean(savedTimer.isTimerRunning));
            setTimerStartedAt(resumedAt);
          }
        } catch (storageError) {
          console.warn("Impossible de restaurer le chronomètre :", storageError);
        }
      }

      // 3. Initialiser les performances par défaut avec les objectifs initiaux du coach
      const initialPerf = {};
      (exList || []).forEach((ex) => {
        for (let i = 0; i < ex.sets; i++) {
          initialPerf[`${ex.id}-${i}`] = {
            reps: ex.reps || "",
            weight: ex.target_weight || ""
          };
        }
      });
      setActualPerformances(initialPerf);
      setLoadedProgramId(programId);
    } catch (err) {
      if (isActive()) console.error("Erreur lors du chargement de la séance :", err);
    } finally {
      if (isActive()) setLoading(false);
    }
  }

  // Chargement des données de la séance au montage du composant
  useEffect(() => {
    let active = true;
    if (programId) {
      setLoadedProgramId(null);
      setTimerStorageKey(null);
      setIsStarted(false);
      setIsTimerRunning(false);
      setTimerStartedAt(null);
      setTimerBaseSeconds(0);
      setTimerSeconds(0);
      setCompletedSets({});
      setExerciseComments({});
      setStudentComment("");
      fetchWorkout(() => active);
    }
    return () => { active = false; };
  }, [programId]);

  // Déclenchement du démarrage de la séance et du chrono
  const startWorkout = () => {
    const startedAt = Date.now();
    setIsStarted(true);
    setIsTimerRunning(true);
    setTimerBaseSeconds(0);
    setTimerSeconds(0);
    setTimerStartedAt(startedAt);
  };

  const toggleWorkoutTimer = () => {
    if (isTimerRunning && timerStartedAt) {
      const elapsed = timerBaseSeconds + Math.max(0, Math.floor((Date.now() - timerStartedAt) / 1000));
      setTimerBaseSeconds(elapsed);
      setTimerSeconds(elapsed);
      setTimerStartedAt(null);
      setIsTimerRunning(false);
      return;
    }
    setTimerBaseSeconds(timerSeconds);
    setTimerStartedAt(Date.now());
    setIsTimerRunning(true);
  };

  // Basculer l'état validé/non validé d'une série spécifique
  const toggleSetCheck = (exId, setIdx) => {
    if (!isStarted) return;
    const key = `${exId}-${setIdx}`;
    setCompletedSets((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Mettre à jour les répétitions ou le poids réel d'une série
  const handlePerfChange = (exId, setIdx, field, value) => {
    const key = `${exId}-${setIdx}`;
    setActualPerformances((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || {}),
        [field]: value
      }
    }));
  };

  // Enregistrer le commentaire de l'élève pour un exercice précis
  const handleExerciseCommentChange = (exId, value) => {
    setExerciseComments((prev) => ({
      ...prev,
      [exId]: value
    }));
  };

  // Sauvegarde finale de la séance dans la table workout_logs
  const handleFinishWorkout = async () => {
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();

      // Structuration des données de performance pour compatibilité avec l'affichage de l'historique
      const formattedPerformances = exercises.map((ex) => {
        const setsData = [];
        
        for (let i = 0; i < ex.sets; i++) {
          const key = `${ex.id}-${i}`;
          const perf = actualPerformances[key] || {};
          const isDone = !!completedSets[key];

          setsData.push({
            set_index: i + 1,
            reps: perf.reps || (isOpenFormatExercise(ex.name) ? "-" : ex.reps || "-"),
            weight: perf.weight || ex.target_weight || null,
            completed: isDone
          });
        }

        return {
          exercise_id: ex.id,
          name: ex.name,
          comment: exerciseComments[ex.id] || null,
          sets: setsData
        };
      });

      // Insertion dans Supabase
      const { error } = await supabase.from("workout_logs").insert([
        {
          program_id: programId,
          user_id: user.id,
          completed_at: program?.user_id && program?.scheduled_at ? program.scheduled_at : new Date().toISOString(),
          duration_seconds: isTimerRunning && timerStartedAt
            ? timerBaseSeconds + Math.max(0, Math.floor((Date.now() - timerStartedAt) / 1000))
            : timerSeconds,
          completed_sets: completedSets,
          actual_performances: formattedPerformances,
          prescribed_exercises: exercises.map((ex, index) => ({ exercise_id: ex.id, name: ex.name, sets: ex.sets, reps: ex.reps, target_weight: ex.target_weight, coach_comment: ex.coach_comment || null, order_index: ex.order_index ?? index })),
          exercise_comments: exerciseComments,
          student_comment: studentComment,
          status: "completed"
        }
      ]);

      if (error) throw error;
      clearDraft();
      try { await sendPushNotificationSignal("session_completed", programId); }
      catch (notificationError) { console.warn("Notification indisponible :", notificationError); }
      if (timerStorageKey) {
        try {
          localStorage.removeItem(timerStorageKey);
        } catch (storageError) {
          console.warn("Impossible de supprimer le chronomètre sauvegardé :", storageError);
        }
      }
      alert("Séance enregistrée avec succès ! 💪");
      window.location.href = "/client";
    } catch (err) {
      alert("Erreur lors de l'enregistrement : " + err.message);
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

  const exerciseGroups = [];
  exercises.forEach((exercise, index) => {
    const previous = exerciseGroups[exerciseGroups.length - 1];
    if (previous && exercise.order_index != null && previous.order_index === exercise.order_index) previous.items.push({ exercise, index });
    else exerciseGroups.push({ order_index: exercise.order_index, items: [{ exercise, index }] });
  });

  return (
    <div className="min-h-screen w-full max-w-2xl mx-auto overflow-x-hidden bg-slate-950 text-slate-100 font-sans px-3 py-4 sm:p-6 pb-24">
      <Link href="/client" className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-amber-400 mb-4">
        <ArrowLeft className="w-4 h-4" />
        <span>Retour aux séances</span>
      </Link>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4 mb-6">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 bg-amber-400/10 px-2.5 py-1 rounded-full border border-amber-400/20">
            Aperçu de la séance
          </span>
          <h1 className="text-2xl font-black text-white mt-2">{program?.title}</h1>
          <p className="text-xs text-slate-400 mt-1">
            {exercises.length} exercice{exercises.length > 1 ? "s" : ""} prévu{exercises.length > 1 ? "s" : ""}
          </p>

          {program?.coach_note && (
            <p className="text-xs text-slate-300 bg-slate-950 p-3 rounded-xl border border-slate-800 mt-3">
              💡 <span className="font-bold text-amber-400">Note du coach :</span> {program.coach_note}
            </p>
          )}
        </div>

        {!isStarted ? (
          <button
            onClick={startWorkout}
            className="w-full py-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm rounded-xl shadow-xl flex items-center justify-center gap-2 transition-all mt-2 cursor-pointer"
          >
            <Play className="w-5 h-5 fill-slate-950" />
            <span>COMMENCER L&apos;ENTRAÎNEMENT</span>
          </button>
        ) : (
          <div className="bg-slate-950 border border-amber-400/30 rounded-xl p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Timer className="w-5 h-5 text-amber-400 animate-pulse" />
              <span className="text-2xl font-black font-mono text-white">{formatTime(timerSeconds)}</span>
            </div>
            <button 
              onClick={toggleWorkoutTimer}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs font-bold text-white transition-colors cursor-pointer"
            >
              {isTimerRunning ? "Pause" : "Reprendre"}
            </button>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <Dumbbell className="w-4 h-4 text-amber-400" />
          <span>Aperçu des exercices ({exercises.length})</span>
        </h2>

        {exerciseGroups.map((group, groupIndex) => <section key={group.order_index ?? groupIndex} className={group.items.length > 1 ? "rounded-2xl border-2 border-violet-400/50 bg-violet-500/10 p-2.5 sm:p-4" : "space-y-2"}>{group.items.length > 1 && <div className="mb-2 flex items-center justify-between rounded-xl bg-violet-400/15 px-3 py-2 text-[10px] font-black uppercase tracking-wide text-violet-200"><span>Superset · enchaîner ces exercices</span><span>{group.items[0].exercise.sets} séries communes</span></div>}<div className={group.items.length > 1 ? "overflow-x-auto pb-2 touch-pan-x" : ""}><div className={group.items.length > 1 ? "grid min-w-[32rem] grid-cols-2 gap-2 sm:gap-3" : "space-y-2"}>{group.items.map(({ exercise: ex, index: idx }) => {
          const exerciseFormat = getExerciseFormat(ex.name);
          const isSpecial = exerciseFormat !== "standard";
          const tabata = parseTabataDetails(ex.reps);
          const inSuperset = group.items.length > 1;
          const color = inSuperset ? "border-violet-300/30 bg-slate-950/90" : exerciseFormat === "warmup" ? "border-cyan-400/50 bg-cyan-950/40" : exerciseFormat === "wod" ? "border-orange-400/50 bg-orange-950/40" : exerciseFormat === "tabata" ? "border-fuchsia-400/50 bg-fuchsia-950/40" : "border-blue-400/40 bg-blue-950/35";
          return (
          <div key={ex.id} className={`min-w-0 w-full rounded-xl border p-3 sm:p-3.5 space-y-2.5 shadow-sm ${color}`}>
            <div className="flex flex-wrap justify-between items-start gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="text-sm font-black text-amber-400">{idx + 1}.</span>
                <h3 className="min-w-0 break-words font-bold text-base text-white">{ex.name}</h3>
              </div>
              <span className="text-xs font-medium text-slate-300 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800 whitespace-pre-wrap break-words">
                {exerciseFormat === "tabata" ? `${tabata.work}s travail · ${tabata.rest}s repos · ${ex.sets} tours` : isSpecial ? (exerciseFormat === "wod" ? "WOD" : "Échauffement") : `${ex.sets} séries • ${ex.reps} reps ${ex.target_weight ? `• ${ex.target_weight} kg` : ""}`}
              </span>
            </div>

            {exerciseFormat === "tabata" && tabata.description && <p className="whitespace-pre-wrap rounded-lg bg-fuchsia-400/10 p-2 text-[15px] leading-relaxed text-fuchsia-100">{tabata.description}</p>}
            {isSpecial && exerciseFormat !== "tabata" && ex.reps && <p className={`whitespace-pre-wrap rounded-lg px-2.5 py-1.5 text-[15px] ${exerciseFormat === "wod" ? "bg-orange-400/10 text-orange-100" : "bg-cyan-400/10 text-cyan-100"}`}>{ex.reps}</p>}
            {ex.coach_comment && (
              <p className="whitespace-pre-wrap text-[15px] text-amber-300/90 bg-amber-400/10 px-2.5 py-1.5 rounded-lg border border-amber-400/20 italic">
                💡 {ex.coach_comment}
              </p>
            )}
            {normalizeExerciseVideoLinks(ex.video_links).length > 0 && <div className="flex flex-wrap gap-2 pt-0.5">
              {normalizeExerciseVideoLinks(ex.video_links).map((video, videoIndex) => <a key={`${video.url}-${videoIndex}`} href={video.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-sky-400/25 bg-sky-400/5 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 transition hover:border-sky-300/50 hover:bg-sky-400/10">
                <Play className="h-3 w-3" />{video.label || (normalizeExerciseVideoLinks(ex.video_links).length > 1 ? `Vidéo ${videoIndex + 1}` : "Voir la vidéo")}
              </a>)}
            </div>}

            {isStarted && (
              <div className="space-y-2 pt-2 border-t border-slate-800/80">
                {Array.from({ length: ex.sets }).map((_, setIdx) => {
                  const key = `${ex.id}-${setIdx}`;
                  const isDone = completedSets[key];
                  const perf = actualPerformances[key] || {};

                  return (
                    <div key={setIdx} className={`p-2.5 rounded-lg border transition-all ${isDone ? "bg-amber-400/10 border-amber-400/50" : "bg-slate-950 border-slate-800"}`}>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-sm font-bold uppercase text-slate-300">{exerciseFormat === "tabata" ? `Tour ${setIdx + 1}` : `Série ${setIdx + 1}`}</span>
                        <button
                          type="button"
                          onClick={() => toggleSetCheck(ex.id, setIdx)}
                          className={`px-2.5 py-0.5 rounded-md text-xs font-bold flex items-center gap-1 border transition-colors cursor-pointer ${isDone ? "bg-amber-400 text-slate-950 border-amber-400" : "bg-slate-900 text-slate-400 border-slate-700"}`}
                        >
                          <Check className="w-3 h-3" /> {isDone ? "Validée" : "Valider"}
                        </button>
                      </div>

                      <div className={`grid ${isSpecial ? "grid-cols-1" : "grid-cols-2"} gap-2`}>
                        <div>
                          {isSpecial ? <textarea rows={2} value={perf.reps || ""} onChange={(e) => handlePerfChange(ex.id, setIdx, "reps", e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-md py-2 px-2.5 text-sm text-white focus:outline-none focus:border-amber-400 resize-y" placeholder={exerciseFormat === "wod" ? "Résultat / temps / score du WOD" : "Détails réalisés pour l’échauffement"} /> :
                          <input
                            type="text"
                            value={perf.reps}
                            onChange={(e) => handlePerfChange(ex.id, setIdx, "reps", e.target.value)}
                            className="w-full bg-slate-900 border border-slate-800 rounded-md py-2 px-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                            placeholder={exerciseFormat === "tabata" ? "Résultat du tour" : `Reps (${ex.reps})`}
                          />}
                        </div>
                        {!isSpecial && <div>
                          <input
                            type="text"
                            value={perf.weight}
                            onChange={(e) => handlePerfChange(ex.id, setIdx, "weight", e.target.value)}
                            className="w-full bg-slate-900 border border-slate-800 rounded-lg py-1 px-2 text-xs text-white focus:outline-none focus:border-amber-400"
                            placeholder={`Poids (${ex.target_weight || "0"})`}
                          />
                        </div>}
                      </div>
                    </div>
                  );
                })}

                <div className="pt-1">
                  <input
                    type="text"
                    value={exerciseComments[ex.id] || ""}
                    placeholder="Commentaire sur cet exercice (ex: bonnes sensations...)"
                    onChange={(e) => handleExerciseCommentChange(ex.id, e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg py-2 px-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>
            )}
          </div>
        ); })}</div></div></section>)}

        {isStarted && (
          <div className="space-y-4 pt-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
              <label className="block text-xs font-bold uppercase text-slate-400 flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-amber-400" />
                <span>Commentaire global pour le coach</span>
              </label>
              <textarea
                rows={2}
                value={studentComment}
                onChange={(e) => setStudentComment(e.target.value)}
                placeholder="Ex: Super séance, un peu de fatigue sur la fin..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white resize-none focus:outline-none focus:border-amber-400"
              />
            </div>

            <button
              onClick={handleFinishWorkout}
              disabled={saving}
              className="w-full py-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm rounded-2xl shadow-xl flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              <span>{saving ? "ENREGISTREMENT..." : "TERMINER ET ENVOYER AU COACH"}</span>
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
