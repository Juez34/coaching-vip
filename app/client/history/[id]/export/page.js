"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowLeft, Download, Dumbbell, Loader2, Printer } from "lucide-react";
import { supabase } from "../../../../../lib/supabase";
import { getExerciseFormat, parseTabataDetails } from "../../../../../lib/exerciseFormat";
import { localDateInputValue } from "../../../../../lib/sessionCalendar";

function slug(value) {
  return String(value || "eleve").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "eleve";
}

export default function StudentWorkoutExportPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const programId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const logId = searchParams.get("log");
  const [state, setState] = useState({ loading: true, program: null, profile: null, log: null, error: "" });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Connectez-vous pour exporter cette séance.");
        const { data: program, error: programError } = await supabase.from("programs").select("*, exercises(*)").eq("id", programId).maybeSingle();
        if (programError) throw programError;
        if (!program || String(program.student_id) !== String(user.id) && String(program.user_id) !== String(user.id)) throw new Error("Cette séance n’est pas accessible depuis votre compte.");
        let log = null;
        if (logId) {
          const { data, error } = await supabase.from("workout_logs").select("id, user_id, program_id, completed_at, created_at, duration_seconds, actual_performances, exercise_comments, student_comment").eq("id", logId).eq("program_id", programId).eq("user_id", user.id).maybeSingle();
          if (error) throw error;
          if (!data) throw new Error("Cette séance réalisée est introuvable.");
          log = data;
        }
        const { data: profile } = await supabase.from("profiles").select("full_name, first_name, last_name").eq("id", user.id).maybeSingle();
        if (active) setState({ loading: false, program, profile, log, error: "" });
      } catch (error) {
        if (active) setState({ loading: false, program: null, profile: null, log: null, error: error.message || "La séance n’a pas pu être chargée." });
      }
    }
    if (programId) load();
    return () => { active = false; };
  }, [programId, logId]);

  const filename = useMemo(() => {
    const { program, profile, log } = state;
    if (!program) return "coaching_vip_seance";
    const name = profile?.last_name && profile?.first_name ? `${slug(profile.last_name)}_${slug(profile.first_name)}` : slug(profile?.full_name);
    const date = localDateInputValue(log?.completed_at || log?.created_at || program.scheduled_at || program.created_at) || "sans_date";
    return `${name}_${date}`;
  }, [state]);

  useEffect(() => {
    if (!state.program) return undefined;
    const previousTitle = document.title;
    document.title = filename;
    return () => { document.title = previousTitle; };
  }, [state.program, filename]);

  if (state.loading) return <div className="min-h-screen bg-slate-950 flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-amber-400" /></div>;
  if (state.error || !state.program) return <main className="min-h-screen bg-slate-950 p-6 text-sm text-rose-300">{state.error || "Séance introuvable."}</main>;

  const { program, profile, log } = state;
  const studentName = profile?.full_name || [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || "Élève";
  let performances = log?.actual_performances;
  if (typeof performances === "string") { try { performances = JSON.parse(performances); } catch { performances = []; } }
  performances = Array.isArray(performances) ? performances : Object.values(performances || {}).filter((item) => item && typeof item === "object");
  let comments = log?.exercise_comments;
  if (typeof comments === "string") { try { comments = JSON.parse(comments); } catch { comments = {}; } }
  const exercises = [...(program.exercises || [])].sort((a, b) => (a.order_index ?? a.id) - (b.order_index ?? b.id));
  const exerciseGroups = [];
  exercises.forEach((exercise) => { const last = exerciseGroups[exerciseGroups.length - 1]; if (last && exercise.order_index != null && last.order_index === exercise.order_index) last.items.push(exercise); else exerciseGroups.push({ order_index: exercise.order_index, items: [exercise] }); });
  const date = log?.completed_at || log?.created_at || program.scheduled_at || program.created_at;
  const formattedDate = date ? new Date(date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "Date non renseignée";

  return <main className="min-h-screen bg-slate-100 px-4 py-6 text-slate-900 sm:px-6 print:bg-white print:p-0">
    <style>{`@page{size:A4;margin:8mm}@media print{.no-print{display:none!important}.pdf-sheet{width:100%!important;max-width:none!important;margin:0!important;padding:0!important;box-shadow:none!important;border:0!important;border-radius:0!important}.pdf-header{padding:8px 12px!important}.pdf-header h1{font-size:18px!important;line-height:1.15!important;margin-top:2px!important}.pdf-header .pdf-badge{display:none!important}.pdf-content{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px!important;padding:8px!important}.pdf-full{grid-column:1/-1!important;margin:0!important;padding:6px 8px!important}.pdf-exercise-single{grid-column:span 1!important}.pdf-exercise-single .pdf-exercise-grid{display:contents!important}.pdf-superset{grid-column:1/-1!important}.pdf-superset .pdf-exercise-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:6px!important}.pdf-card{padding:7px!important;border-radius:7px!important}.pdf-card h2{font-size:11px!important;line-height:1.2!important}.pdf-card p{font-size:9px!important;line-height:1.25!important;margin-top:3px!important}.pdf-card ul{margin-top:3px!important}.pdf-card li{font-size:8px!important;line-height:1.2!important}.pdf-footer{padding:5px 10px!important;font-size:7px!important}.pdf-exercise{break-inside:avoid;page-break-inside:avoid}.pdf-header,.pdf-badge{-webkit-print-color-adjust:exact;print-color-adjust:exact}}`}</style>
    <div className="no-print mx-auto mb-4 flex max-w-4xl items-center justify-between gap-3"><Link href={log ? `/client/history/${programId}` : "/client"} className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-amber-700"><ArrowLeft className="h-4 w-4" />Retour</Link><button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300"><Download className="h-4 w-4" />Imprimer / enregistrer en PDF</button></div>
    <article className="pdf-sheet mx-auto max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
      <header className="pdf-header bg-slate-950 px-7 py-7 text-white sm:px-10"><div className="flex items-center justify-between gap-4"><div><p className="text-[10px] font-black uppercase tracking-[0.25em] text-amber-400">COACHING VIP</p><h1 className="mt-3 text-3xl font-black">{program.title}</h1><p className="mt-1 text-sm text-slate-300">Séance de {studentName}</p></div><div className="pdf-badge rounded-2xl border border-amber-400/40 bg-amber-400/10 p-3 text-amber-300"><Dumbbell className="h-6 w-6" /></div></div><div className="mt-6 border-t border-slate-700 pt-3 text-xs capitalize text-slate-300">{formattedDate}{log && " · Séance réalisée"}</div></header>
      <section className="pdf-content grid grid-cols-2 gap-2 p-4 sm:gap-3 sm:p-10">{log && <div className="pdf-full col-span-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">Séance réalisée{log.duration_seconds ? ` · ${Math.floor(log.duration_seconds / 60)} min` : ""}</div>}{program.coach_note && <div className="pdf-full rounded-xl border-l-4 border-amber-400 bg-amber-50 p-4"><p className="text-[10px] font-black uppercase tracking-wide text-amber-800">Note du coach</p><p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{program.coach_note}</p></div>}
        {exerciseGroups.map((group, groupIndex) => <div key={group.order_index ?? groupIndex} className={group.items.length > 1 ? "pdf-superset rounded-xl border-2 border-violet-300 bg-violet-50 p-2" : "pdf-exercise-single"}><div className={group.items.length > 1 ? "pdf-exercise-grid grid grid-cols-2 gap-2" : "pdf-exercise-grid"}>{group.items.map((exercise) => { const isSuperset = group.items.length > 1; const format = getExerciseFormat(exercise.name); const tabata = parseTabataDetails(exercise.reps); const performance = performances.find((item) => String(item.exercise_id) === String(exercise.id) || String(item.name || "").toLowerCase() === String(exercise.name || "").toLowerCase()); const sets = Array.isArray(performance?.sets) ? performance.sets : []; return <section key={exercise.id} className={`pdf-exercise pdf-card rounded-xl border-2 p-4 ${isSuperset ? "border-violet-400 bg-violet-50" : format === "warmup" ? "border-cyan-300 bg-cyan-50" : format === "wod" ? "border-orange-300 bg-orange-50" : format === "tabata" ? "border-fuchsia-300 bg-fuchsia-50" : "border-blue-300 bg-blue-50"}` }><h2 className="text-sm font-black text-slate-950">{exercise.name}</h2>{isSuperset && <p className="mt-1 rounded-lg bg-violet-100 px-2 py-1 text-[9px] font-black uppercase tracking-wide text-violet-800">⚡ Superset · {exercise.sets} séries communes</p>}<p className="mt-2 text-xs font-semibold text-slate-600">{format === "tabata" ? `${tabata.work}s travail · ${tabata.rest}s repos · ${exercise.sets} tours` : format !== "standard" ? (format === "wod" ? "WOD" : "Échauffement") : `${exercise.sets || "—"} séries · ${exercise.reps || "—"} répétitions${exercise.target_weight ? ` · ${exercise.target_weight} kg` : ""}`}</p>{format === "tabata" && tabata.description ? <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{tabata.description}</p> : format !== "standard" && exercise.reps && <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{exercise.reps}</p>}{exercise.coach_comment && <p className="mt-3 whitespace-pre-wrap border-t border-slate-100 pt-2 text-xs leading-relaxed text-slate-600">{exercise.coach_comment}</p>}{log && <div className="mt-3 border-t border-slate-100 pt-2"><p className="text-[10px] font-black uppercase tracking-wide text-emerald-800">Vos résultats</p>{sets.length ? <ul className="mt-1 space-y-1 text-xs text-slate-700">{sets.map((set, index) => <li key={index}>Série {set.set_index || index + 1} · {set.completed ? "Validée" : "Non validée"} · {set.reps || "—"}{set.weight ? ` · ${set.weight} kg` : ""}</li>)}</ul> : <p className="mt-1 text-xs text-slate-500">Aucun détail de série saisi.</p>}{(performance?.comment || comments?.[exercise.id]) && <p className="mt-2 whitespace-pre-wrap text-xs italic text-slate-600">Note : {performance?.comment || comments[exercise.id]}</p>}</div>}</section>; })}</div></div>)}
        {!exercises.length && <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">Aucun exercice ajouté.</p>}{log?.student_comment && <div className="pdf-full rounded-xl border-l-4 border-sky-500 bg-sky-50 p-4"><p className="text-[10px] font-black uppercase tracking-wide text-sky-800">Votre commentaire</p><p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{log.student_comment}</p></div>}
      </section><footer className="pdf-footer border-t border-slate-200 px-7 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-400 sm:px-10">Coaching VIP · Programme d’entraînement</footer>
    </article><div className="no-print mx-auto mt-3 flex max-w-4xl items-center justify-center gap-2 text-[11px] text-slate-500"><Printer className="h-3.5 w-3.5" />Dans la fenêtre d’impression, choisissez « Enregistrer en PDF ».</div>
  </main>;
}
