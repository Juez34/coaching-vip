"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowLeft, Download, Dumbbell, Loader2, Printer } from "lucide-react";
import { supabase } from "../../../../../lib/supabase";
import { getExerciseFormat, parseTabataDetails } from "../../../../../lib/exerciseFormat";
import { localDateInputValue } from "../../../../../lib/sessionCalendar";

function slug(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "eleve";
}

export default function ExportWorkoutPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const programId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const logId = searchParams.get("log");
  const [loading, setLoading] = useState(true);
  const [program, setProgram] = useState(null);
  const [student, setStudent] = useState(null);
  const [workoutLog, setWorkoutLog] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data, error: programError } = await supabase.from("programs").select("*, exercises(*)").eq("id", programId).single();
        if (programError) throw programError;
        const profileId = data.student_id || data.user_id;
        let profile = null;
        if (profileId) {
          const { data: accountProfile, error: profileError } = await supabase.from("profiles").select("full_name, first_name, last_name").eq("id", profileId).maybeSingle();
          if (profileError) throw profileError;
          profile = accountProfile;
        }
        if (!profile && data.coach_client_id) {
          const { data: offlineProfile, error: offlineError } = await supabase.from("coach_clients").select("full_name").eq("id", data.coach_client_id).maybeSingle();
          if (offlineError) throw offlineError;
          profile = offlineProfile;
        }
        let logQuery = supabase.from("workout_logs").select("id, completed_at, created_at, duration_seconds, actual_performances, exercise_comments, student_comment");
        logQuery = logId ? logQuery.eq("id", logId) : logQuery.eq("program_id", programId).order("completed_at", { ascending: false }).limit(1);
        const { data: logs, error: logError } = await logQuery;
        if (logError) throw logError;
        if (!active) return;
        setProgram(data);
        setStudent(profile);
        setWorkoutLog(Array.isArray(logs) ? logs[0] || null : logs);
      } catch (loadError) {
        if (active) setError(loadError.message || "La séance n’a pas pu être chargée.");
      } finally {
        if (active) setLoading(false);
      }
    }
    if (programId) load();
    return () => { active = false; };
  }, [programId, logId]);

  const filename = useMemo(() => {
    if (!program) return "coaching_vip_seance";
    const name = student?.last_name && student?.first_name
      ? `${slug(student.last_name)}_${slug(student.first_name)}`
      : slug(student?.full_name);
    const date = localDateInputValue(workoutLog?.completed_at || workoutLog?.created_at || program.scheduled_at || program.created_at) || "sans_date";
    return `${name}_${date}`;
  }, [program, student, workoutLog]);

  useEffect(() => {
    if (!program) return undefined;
    const previousTitle = document.title;
    document.title = filename;
    return () => { document.title = previousTitle; };
  }, [program, filename]);

  const exerciseGroups = useMemo(() => {
    if (!program) return [];
    const exercises = [...(program.exercises || [])].sort((a, b) => (a.order_index ?? a.id) - (b.order_index ?? b.id));
    const counts = exercises.reduce((result, exercise) => ({ ...result, [exercise.order_index]: (result[exercise.order_index] || 0) + 1 }), {});
    const groups = [];
    for (const exercise of exercises) {
      const key = counts[exercise.order_index] > 1 ? `group-${exercise.order_index}` : `exercise-${exercise.id}`;
      let group = groups.find((item) => item.key === key);
      if (!group) { group = { key, isSuperset: counts[exercise.order_index] > 1, items: [] }; groups.push(group); }
      group.items.push(exercise);
    }
    return groups;
  }, [program]);

  if (loading) return <div className="min-h-screen bg-slate-950 flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-amber-400" /></div>;
  if (error || !program) return <main className="min-h-screen bg-slate-950 p-6 text-sm text-rose-300">{error || "Séance introuvable."}</main>;

  const studentName = student?.full_name || [student?.first_name, student?.last_name].filter(Boolean).join(" ") || "Élève";
  let rawPerformances = workoutLog?.actual_performances;
  if (typeof rawPerformances === "string") { try { rawPerformances = JSON.parse(rawPerformances); } catch { rawPerformances = []; } }
  const performances = Array.isArray(rawPerformances) ? rawPerformances : Object.values(rawPerformances || {}).filter((value) => value && typeof value === "object");
  let rawComments = workoutLog?.exercise_comments;
  if (typeof rawComments === "string") { try { rawComments = JSON.parse(rawComments); } catch { rawComments = {}; } }
  const exerciseComments = rawComments || {};
  const sessionDate = workoutLog?.completed_at || workoutLog?.created_at || program.scheduled_at || program.created_at;
  const formattedDate = sessionDate ? new Date(sessionDate).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "Date non renseignée";

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-6 text-slate-900 sm:px-6 print:bg-white print:p-0">
      <style>{`@page{size:A4;margin:8mm}@media print{.no-print{display:none!important}.pdf-sheet{width:100%!important;max-width:none!important;margin:0!important;padding:0!important;box-shadow:none!important;border:0!important;border-radius:0!important}.pdf-header{padding:8px 12px!important}.pdf-header h1{font-size:18px!important;line-height:1.15!important;margin-top:2px!important}.pdf-header .pdf-badge{display:none!important}.pdf-content{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px!important;padding:8px!important}.pdf-full{grid-column:1/-1!important;margin:0!important;padding:6px 8px!important}.pdf-exercise-single{grid-column:span 1!important}.pdf-exercise-single .pdf-exercise-grid{display:contents!important}.pdf-superset{grid-column:1/-1!important}.pdf-superset .pdf-exercise-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:6px!important}.pdf-card{padding:7px!important;border-radius:7px!important}.pdf-card h2{font-size:11px!important;line-height:1.2!important}.pdf-card p{font-size:9px!important;line-height:1.25!important;margin-top:3px!important}.pdf-card ul{margin-top:3px!important}.pdf-card li{font-size:8px!important;line-height:1.2!important}.pdf-footer{padding:5px 10px!important;font-size:7px!important}.pdf-exercise{break-inside:avoid;page-break-inside:avoid}.pdf-header,.pdf-badge{-webkit-print-color-adjust:exact;print-color-adjust:exact}}`}</style>
      <div className="no-print mx-auto mb-4 flex max-w-4xl items-center justify-between gap-3">
        <Link href={`/coach/students/${program.coach_client_id || program.student_id || program.user_id}`} className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-amber-700"><ArrowLeft className="h-4 w-4" />Retour au dossier</Link>
        <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300"><Download className="h-4 w-4" />Exporter en PDF</button>
      </div>
      <article className="pdf-sheet mx-auto max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <header className="pdf-header bg-slate-950 px-7 py-7 text-white sm:px-10">
          <div className="flex items-center justify-between gap-4">
            <div><p className="text-[10px] font-black uppercase tracking-[0.25em] text-amber-400">COACHING VIP</p><h1 className="mt-3 text-3xl font-black">{program.title}</h1><p className="mt-1 text-sm text-slate-300">Séance préparée pour {studentName}</p></div>
            <div className="pdf-badge rounded-2xl border border-amber-400/40 bg-amber-400/10 p-3 text-amber-300"><Dumbbell className="h-6 w-6" /></div>
          </div>
            <div className="mt-6 border-t border-slate-700 pt-3 text-xs capitalize text-slate-300">{formattedDate}{workoutLog && " · Séance réalisée"}</div>
        </header>
        <section className="pdf-content space-y-4 p-6 sm:p-10">
          {workoutLog && <div className="pdf-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">Séance réalisée{workoutLog.duration_seconds ? ` · ${Math.floor(workoutLog.duration_seconds / 60)} min` : ""}</div>}
          {program.coach_note && <div className="pdf-full rounded-xl border-l-4 border-amber-400 bg-amber-50 p-4"><p className="text-[10px] font-black uppercase tracking-wide text-amber-800">Note du coach</p><p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{program.coach_note}</p></div>}
          {exerciseGroups.map((group, groupIndex) => <div key={group.key} className={`pdf-exercise ${group.isSuperset ? "pdf-superset" : "pdf-exercise-single"}`}>
            {group.isSuperset && <p className="mb-2 text-[10px] font-black uppercase tracking-widest text-amber-700">Superset {groupIndex + 1}</p>}
            <div className={`pdf-exercise-grid grid gap-3 ${group.isSuperset ? "grid-cols-2" : "grid-cols-1"}`}>
              {group.items.map((exercise) => {
                const format = getExerciseFormat(exercise.name);
                const isSpecial = format !== "standard";
                const tabata = parseTabataDetails(exercise.reps);
                return <section key={exercise.id} className={`pdf-card rounded-xl border-2 p-4 ${group.isSuperset ? "border-violet-300 bg-violet-50" : format === "warmup" ? "border-cyan-300 bg-cyan-50" : format === "wod" ? "border-orange-300 bg-orange-50" : format === "tabata" ? "border-fuchsia-300 bg-fuchsia-50" : "border-blue-300 bg-blue-50"}`}>
                  <h2 className="text-sm font-black text-slate-950">{exercise.name}</h2>
                  <p className="mt-2 text-xs font-semibold text-slate-600">{format === "tabata" ? `${tabata.work}s travail · ${tabata.rest}s repos · ${exercise.sets} tours` : isSpecial ? (format === "wod" ? "WOD" : "Échauffement") : `${exercise.sets || "—"} séries · ${exercise.reps || "—"} répétitions${exercise.target_weight ? ` · ${exercise.target_weight} kg` : ""}`}</p>
                  {format === "tabata" && tabata.description ? <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{tabata.description}</p> : isSpecial && format !== "tabata" && <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{exercise.reps}</p>}
                  {exercise.coach_comment && <div className="mt-3 whitespace-pre-wrap border-t border-slate-100 pt-2 text-xs leading-relaxed text-slate-600">{exercise.coach_comment}</div>}
                  {workoutLog && (() => {
                    const performance = performances.find((item) => String(item.exercise_id) === String(exercise.id) || String(item.name || "").toLowerCase() === String(exercise.name || "").toLowerCase());
                    const sets = Array.isArray(performance?.sets) ? performance.sets : [];
                    const note = performance?.comment || exerciseComments[exercise.id];
                    return <div className="mt-3 border-t border-slate-100 pt-2">
                      <p className="text-[10px] font-black uppercase tracking-wide text-emerald-800">Résultats de l’élève</p>
                      {sets.length ? <ul className="mt-1 space-y-1 text-xs text-slate-700">{sets.map((set, index) => <li key={index}>Série {set.set_index || index + 1} · {set.completed ? "Validée" : "Non validée"} · {set.reps || "—"}{set.weight ? ` · ${set.weight} kg` : ""}</li>)}</ul> : <p className="mt-1 text-xs text-slate-500">Aucun détail de série saisi.</p>}
                      {note && <p className="mt-2 whitespace-pre-wrap text-xs italic text-slate-600">Note de l’élève : {note}</p>}
                    </div>;
                  })()}
                </section>;
              })}
            </div>
          </div>)}
          {!exerciseGroups.length && <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">Aucun exercice ajouté.</p>}
          {workoutLog?.student_comment && <div className="pdf-full rounded-xl border-l-4 border-sky-500 bg-sky-50 p-4"><p className="text-[10px] font-black uppercase tracking-wide text-sky-800">Commentaire de l’élève</p><p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{workoutLog.student_comment}</p></div>}
        </section>
        <footer className="pdf-footer border-t border-slate-200 px-7 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-400 sm:px-10">Coaching VIP · Programme d’entraînement</footer>
      </article>
      <div className="no-print mx-auto mt-3 flex max-w-4xl items-center justify-center gap-2 text-[11px] text-slate-500"><Printer className="h-3.5 w-3.5" />Le bouton ouvre l’impression du navigateur : choisis « Enregistrer en PDF ».</div>
    </main>
  );
}
