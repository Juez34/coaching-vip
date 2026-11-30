"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Download, Dumbbell, Loader2 } from "lucide-react";
import { supabase } from "../../../../../lib/supabase";
import { collectPlannedProgressRows, collectSessionProgressRows, groupProgressByMovement, progressRowsToCsv } from "../../../../../lib/sessionProgress";

function filePart(value) {
  return String(value || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "eleve";
}

export default function StudentProgressPage() {
  const params = useParams();
  const studentId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState(null);
  const [logs, setLogs] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [trackedMovements, setTrackedMovements] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadProgress() {
      try {
        setLoading(true);
        const { data: { user: coach } } = await supabase.auth.getUser();
        if (!coach) throw new Error("Connectez-vous avec le compte coach.");
        const [{ data: profile, error: profileError }, { data: plannedPrograms, error: programsError }, { data: settings, error: settingsError }] = await Promise.all([
          supabase.from("profiles").select("id, full_name, first_name, last_name").eq("id", studentId).maybeSingle(),
          supabase.from("programs").select("id, user_id, student_id, coach_client_id, title, scheduled_at, created_at, exercises(id, name, sets, reps, target_weight, coach_comment)").or(`student_id.eq.${studentId},user_id.eq.${studentId},coach_client_id.eq.${studentId}`).order("scheduled_at", { ascending: false }),
          supabase.from("profiles").select("tracked_movements").eq("id", coach.id).maybeSingle(),
        ]);
        if (profileError) throw profileError;
        if (programsError) throw programsError;
        if (settingsError) throw settingsError;
        let studentRecord = profile;
        if (!studentRecord) {
          const { data: offlineStudent, error: offlineError } = await supabase.from("coach_clients").select("id, full_name, email, linked_user_id").eq("id", studentId).single();
          if (offlineError) throw offlineError;
          studentRecord = offlineStudent;
        }
        const logUserId = studentRecord.linked_user_id || studentId;
        const { data: workouts, error: workoutsError } = await supabase.from("workout_logs").select("id, program_id, user_id, completed_at, created_at, actual_performances, exercise_comments, student_comment, programs(title, exercises(id, name, sets, reps, target_weight, coach_comment))").eq("user_id", logUserId).order("completed_at", { ascending: false });
        if (workoutsError) throw workoutsError;
        if (!active) return;
        setStudent(studentRecord);
        setLogs(workouts || []);
        setPrograms(plannedPrograms || []);
        setTrackedMovements(settings?.tracked_movements || []);
      } catch (loadError) {
        if (active) setError(loadError.message || "Le suivi n’a pas pu être chargé.");
      } finally {
        if (active) setLoading(false);
      }
    }
    if (studentId) loadProgress();
    return () => { active = false; };
  }, [studentId]);

  const rows = useMemo(() => {
    const completed = collectSessionProgressRows(logs, trackedMovements);
    const completedProgramIds = new Set(logs.map((log) => log.program_id).filter(Boolean));
    const pending = collectPlannedProgressRows(programs.filter((program) => !completedProgramIds.has(program.id)), trackedMovements);
    return [...completed, ...pending].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  }, [logs, programs, trackedMovements]);
  const completedCount = logs.length;
  const plannedCount = programs.filter((program) => !logs.some((log) => log.program_id === program.id)).length;
  const movements = useMemo(() => groupProgressByMovement(rows), [rows]);

  const handleDownload = () => {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const name = student?.last_name && student?.first_name
      ? `${filePart(student.last_name)}_${filePart(student.first_name)}`
      : filePart(student?.full_name);
    const blob = new Blob(["\uFEFF", progressRowsToCsv(rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${name}_${date}_progression.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <div className="min-h-screen bg-slate-950 flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-amber-400" /></div>;
  if (error) return <main className="min-h-screen bg-slate-950 p-6 text-sm text-rose-300">{error}</main>;

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 text-slate-100 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6 pb-20">
        <Link href={`/coach/students/${studentId}`} className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-amber-300"><ArrowLeft className="h-4 w-4" />Retour au dossier élève</Link>
        <header className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">COACHING VIP · PROGRESSION</span>
            <h1 className="mt-3 text-2xl font-black text-white">{student?.full_name || "Suivi élève"}</h1>
            <p className="mt-1 text-xs text-slate-400">Séances prévues et performances saisies après réalisation.</p>
          </div>
          <button type="button" onClick={handleDownload} disabled={!rows.length} className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-xs font-black text-slate-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40"><Download className="h-4 w-4" />Exporter le suivi pour Calc</button>
        </header>

        <section className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4"><p className="text-[10px] font-bold uppercase text-slate-500">Séances réalisées</p><p className="mt-1 text-2xl font-black text-white">{completedCount}</p></div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4"><p className="text-[10px] font-bold uppercase text-slate-500">Séances à venir</p><p className="mt-1 text-2xl font-black text-white">{plannedCount}</p></div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4"><p className="text-[10px] font-bold uppercase text-slate-500">Mouvements suivis</p><p className="mt-1 text-2xl font-black text-white">{movements.length}</p></div>
        </section>

        {movements.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900 p-8 text-center text-xs text-slate-400">Ajoutez les mouvements à suivre dans les réglages coach. Les exercices absents du catalogue sont exclus du suivi.</div> : (
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-400"><Dumbbell className="h-4 w-4 text-amber-400" />Suivi par mouvement</div>
            {movements.map((movement) => (
              <article key={movement.name} className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 p-4">
                  <h2 className="text-sm font-black text-white">{movement.name}</h2>
                  {movement.maxWeight !== null && <span className="rounded-lg border border-amber-400/20 bg-amber-400/10 px-2.5 py-1 text-[10px] font-bold text-amber-300">Charge max saisie · {movement.maxWeight} kg</span>}
                </header>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-xs">
                    <thead className="bg-slate-950/70 text-[10px] uppercase text-slate-500"><tr><th className="px-4 py-3">Statut</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Séance</th><th className="px-4 py-3">Séries × reps</th><th className="px-4 py-3">Total reps</th><th className="px-4 py-3">Poids par série</th><th className="px-4 py-3">Note / tempo</th></tr></thead>
                    <tbody>{movement.rows.map((row, index) => <tr key={`${row.date}-${index}`} className="border-t border-slate-800/80 text-slate-300"><td className="whitespace-nowrap px-4 py-3">{row.status}</td><td className="whitespace-nowrap px-4 py-3">{row.displayDate || "—"}</td><td className="px-4 py-3">{row.session}</td><td className="px-4 py-3">{row.sets}</td><td className="px-4 py-3">{row.totalReps}</td><td className="px-4 py-3">{row.weights}</td><td className="max-w-sm whitespace-pre-wrap px-4 py-3 text-slate-400">{row.note || "—"}</td></tr>)}</tbody>
                  </table>
                </div>
              </article>
            ))}
          </section>
        )}
        <p className="text-[11px] text-slate-500">Le fichier exporté est un CSV UTF-8 ouvrable directement dans Calc. Il reprend les données enregistrées dans l’application au moment de l’export.</p>
      </div>
    </main>
  );
}
