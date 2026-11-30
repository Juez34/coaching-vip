"use client";
import React, { useState, useEffect } from "react";
import { supabase } from "../../../../lib/supabase";
import { 
  ArrowLeft, Loader2, Dumbbell, Plus, Trash2, Pencil, Copy, Download, TrendingUp,
  CheckCircle2, Clock, AlertCircle, ChevronRight 
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import SessionCalendar, { SessionViewToggle } from "../../../../components/SessionCalendar";
import { getPersonalRecord, PERSONAL_RECORD_EXERCISES, hasPersonalRecord } from "../../../../lib/personalRecords";
import { localDateKey } from "../../../../lib/sessionCalendar";

export default function CoachStudentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const studentId = params?.id ? (Array.isArray(params.id) ? params.id[0] : params.id) : null;

  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState(null);
  const [programs, setPrograms] = useState([]);
  const [logs, setLogs] = useState([]);
  const [sessionView, setSessionView] = useState("calendar");
  const [selectedCalendarDate, setSelectedCalendarDate] = useState("");

  async function fetchStudentDetails() {
    try {
      setLoading(true);

      // 1. Profil élève
      const { data: studentData, error: studentErr } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", studentId)
        .single();

      if (studentErr) throw studentErr;
      setStudent(studentData);

      // 2. Programmes attribués avec aperçu des exercices
      const { data: progData, error: progErr } = await supabase
        .from("programs")
        .select("*, exercises(id, name, sets, reps)")
        .or(`student_id.eq.${studentId},user_id.eq.${studentId}`)
        .order("created_at", { ascending: false });

      if (progErr) throw progErr;
      setPrograms(progData || []);

      // 3. Logs de l'élève pour connaître les réalisations et l'état de révision
      const { data: logsData, error: logsErr } = await supabase
        .from("workout_logs")
        .select("*")
        .eq("user_id", studentId)
        .order("created_at", { ascending: false });

      if (logsErr) throw logsErr;
      setLogs(logsData || []);

    } catch (err) {
      console.error("Erreur chargement dossier élève :", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (studentId) queueMicrotask(fetchStudentDetails);
  }, [studentId]);

  const calendarEvents = [
    ...programs.filter((program) => program.scheduled_at && !logs.some((log) => log.program_id === program.id)).map((program) => ({
      id: `program-${program.id}`,
      title: program.title,
      date: program.scheduled_at,
      kind: "assigned",
      programId: program.id,
      studentId,
      exercises: program.exercises || [],
      label: "Séance prévue le",
      href: logs.some((log) => log.program_id === program.id)
        ? `/coach/history/program/${program.id}`
        : `/coach/programs/${program.id}/edit`,
    })),
    ...logs.map((log) => {
      const program = programs.find((item) => item.id === log.program_id);
      return {
        id: `workout-${log.id}`,
        title: program?.title || "Séance libre",
        date: log.completed_at || log.created_at,
        kind: "completed",
        programId: log.program_id,
        studentId,
        exercises: program?.exercises || [],
        coachReviewed: log.coach_reviewed,
        log,
        label: "Séance réalisée le",
        href: log.program_id ? `/coach/history/program/${log.program_id}` : `/coach/history/${log.id}`,
      };
    }),
  ];
  const orderedPrograms = [...programs].sort((a, b) => {
    const aDate = a.scheduled_at ? new Date(a.scheduled_at).getTime() : Number.POSITIVE_INFINITY;
    const bDate = b.scheduled_at ? new Date(b.scheduled_at).getTime() : Number.POSITIVE_INFINITY;
    return aDate - bDate || new Date(b.created_at) - new Date(a.created_at);
  });

  const handleDeleteProgram = async (e, programId) => {
    e.preventDefault();
    e.stopPropagation(); // Évite de déclencher la redirection de la carte

    if (!confirm("Es-tu sûr de vouloir supprimer cette séance ?")) return;

    try {
      const { error } = await supabase
        .from("programs")
        .delete()
        .eq("id", programId);

      if (error) throw error;
      setPrograms((prev) => prev.filter((p) => p.id !== programId));
    } catch (err) {
      console.error("Erreur suppression séance :", err);
      alert("Impossible de supprimer cette séance.");
    }
  };

  const handleDuplicateSession = (event) => {
    const date = localDateKey(event.date);
    const query = new URLSearchParams({ source: String(event.programId), student: studentId });
    if (date) query.set("date", date);
    router.push(`/coach/new-program?${query.toString()}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans p-4 sm:p-6 max-w-4xl mx-auto pb-24">
      {/* Bouton Retour */}
      <Link
        href="/coach"
        className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-amber-400 mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Retour à la liste des élèves</span>
      </Link>

      {/* En-tête Profil Élève */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-amber-400 font-black text-xl">
            {student?.full_name ? student.full_name.charAt(0).toUpperCase() : "E"}
          </div>
          <div>
            <h1 className="text-2xl font-black text-white">
              {student?.full_name || "Élève sans nom"}
            </h1>
            <p className="text-xs text-slate-400">{student?.email || "Pas d'email"}</p>
            <div className="flex gap-3 text-[11px] text-slate-500 mt-1">
              <span>Poids: <strong className="text-slate-300">{student?.weight ? `${student.weight} kg` : "N/C"}</strong></span>
              <span>•</span>
              <span>Taille: <strong className="text-slate-300">{student?.height ? `${student.height} cm` : "N/C"}</strong></span>
            </div>
            {PERSONAL_RECORD_EXERCISES.some(({ key }) => hasPersonalRecord(getPersonalRecord(student?.personal_records, key))) && (
              <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Records personnels de l’élève">
                {PERSONAL_RECORD_EXERCISES.filter(({ key }) => hasPersonalRecord(getPersonalRecord(student?.personal_records, key))).map((lift) => {
                  const record = getPersonalRecord(student.personal_records, lift.key);
                  return <span key={lift.key} className="rounded-lg border border-amber-400/20 bg-amber-400/5 px-2 py-1 text-[10px] text-amber-100"><strong>{lift.label}</strong>{record.weight && ` · ${record.weight} kg`}{record.reps && ` × ${record.reps} reps`}</span>;
                })}
              </div>
            )}
          </div>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <Link href={`/coach/students/${studentId}/progress`} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-200 hover:border-amber-400/40 hover:text-amber-300"><TrendingUp className="h-4 w-4" />Suivi & export Calc</Link>
          <Link
            href={`/coach/new-program?student=${studentId}${selectedCalendarDate ? `&date=${selectedCalendarDate}` : ""}`}
            className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold px-4 py-2.5 rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-md"
          >
            <Plus className="w-4 h-4" />
            <span>Créer une séance</span>
          </Link>
        </div>
      </div>

      {/* Section des Séances */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
            <Dumbbell className="w-4 h-4 text-amber-400" />
            <span>Séances attribuées ({programs.length})</span>
          </h2>
          <SessionViewToggle view={sessionView} onChange={setSessionView} />
        </div>

        {programs.length === 0 && sessionView === "list" ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-400 text-xs">
            Aucune séance assignée à cet élève pour le moment.
          </div>
        ) : (
          sessionView === "calendar" ? (
            <>
              {programs.length === 0 && logs.length === 0 && <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-xs text-slate-400">Aucune séance attribuée à cet élève pour le moment.</div>}
              <SessionCalendar events={calendarEvents} isCoach onSelectedDateChange={setSelectedCalendarDate} onDuplicate={handleDuplicateSession} />
            </>
          ) : <div className="space-y-4">
            {orderedPrograms.map((prog) => {
              // Récupérer les logs liés à ce programme
              const programLogs = logs.filter((l) => l.program_id === prog.id);
              const isDone = programLogs.length > 0;
              
              // Détecter s'il existe au moins un log non révisé par le coach
              const hasUnreviewedLog = programLogs.some((l) => !l.coach_reviewed);

              const exercisesList = prog.exercises || [];
              const targetUrl = isDone || prog.user_id === studentId
                ? `/coach/history/program/${prog.id}` 
                : `/coach/programs/${prog.id}/edit`;

              return (
                <div key={prog.id} className="bg-slate-900 border border-slate-800 hover:border-amber-400/50 rounded-2xl p-5 shadow-md transition-all space-y-3">
                <Link href={targetUrl} className="block group cursor-pointer space-y-3">
                  <div className="flex justify-between items-start gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-bold text-white group-hover:text-amber-400 transition-colors">
                          {prog.title}
                        </h3>

                        {/* Badges d'état */}
                        {isDone ? (
                          hasUnreviewedLog ? (
                            <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-400/10 text-amber-400 px-2.5 py-0.5 rounded-full border border-amber-400/20 flex items-center gap-1">
                              <AlertCircle className="w-3 h-3" /> À réviser
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 px-2.5 py-0.5 rounded-full border border-emerald-500/30 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> Réalisée & revue
                            </span>
                          )
                        ) : prog.user_id === studentId ? (
                          <span className="text-[10px] font-bold uppercase tracking-wider bg-violet-500/10 text-violet-300 px-2.5 py-0.5 rounded-full border border-violet-500/30">Ajoutée par l&apos;élève</span>
                        ) : (
                          <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-800 text-slate-400 px-2.5 py-0.5 rounded-full border border-slate-700 flex items-center gap-1">
                            <Clock className="w-3 h-3" /> Non réalisée
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {exercisesList.length} exercice{exercisesList.length > 1 ? "s" : ""}
                      </p>
                    </div>

                    {/* Actions contextuelles */}
                    <div className="flex items-center gap-2">
                      {!isDone && (
                        <button
                          onClick={(e) => handleDeleteProgram(e, prog.id)}
                          className="p-2 text-slate-500 hover:text-rose-400 bg-slate-950 hover:bg-slate-850 border border-slate-800 rounded-xl transition-colors"
                          title="Supprimer la séance"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                      <ChevronRight className="w-5 h-5 text-slate-600 group-hover:text-amber-400 group-hover:translate-x-1 transition-all" />
                    </div>
                  </div>

                  {/* Résumé des exercices */}
                  {exercisesList.length > 0 && (
                    <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3 space-y-1.5">
                      <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider block mb-1">
                        Aperçu des exercices :
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {exercisesList.map((exo) => (
                          <span
                            key={exo.id}
                            className="text-[11px] bg-slate-900 border border-slate-800 text-slate-300 px-2.5 py-1 rounded-lg"
                          >
                            <strong className="text-white">{exo.name}</strong> 
                            {exo.sets && exo.reps && (
                              <span className="text-slate-500 ml-1">({exo.sets}x{exo.reps})</span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </Link>
                <Link href={`/coach/new-program?source=${prog.id}&student=${studentId}`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-[11px] font-bold text-slate-300 hover:border-amber-400/50 hover:text-amber-300" title="Dupliquer cette séance">
                  <Copy className="w-3.5 h-3.5" /> Dupliquer la séance
                </Link>
                <Link href={`/coach/programs/${prog.id}/export${programLogs[0]?.id ? `?log=${programLogs[0].id}` : ""}`} className="ml-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-[11px] font-bold text-slate-300 hover:border-amber-400/50 hover:text-amber-300" title="Exporter cette séance en PDF">
                  <Download className="w-3.5 h-3.5" /> Exporter en PDF
                </Link>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
