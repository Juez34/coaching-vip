"use client";
import React, { useState, useEffect } from "react";
import { supabase } from "../../lib/supabase";
import { 
  Dumbbell, Play, CheckCircle2, Clock, Loader2, ChevronRight, User, Plus, Download
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SessionCalendar, { SessionViewToggle } from "../../components/SessionCalendar";

export default function ClientDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [userProfile, setUserProfile] = useState(null);
  const [programs, setPrograms] = useState([]);
  const [workoutLogs, setWorkoutLogs] = useState([]);
  const [sessionView, setSessionView] = useState("calendar");

  useEffect(() => {
    fetchClientData();
  }, []);

  const fetchClientData = async () => {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();
      setUserProfile(profile);

      const { data: progsData, error: progsErr } = await supabase
        .from("programs")
        .select("*, exercises(id, name, sets, reps, order_index)")
        .or(`student_id.eq.${user.id},user_id.eq.${user.id}`)
        .order("created_at", { ascending: false });

      if (progsErr) throw progsErr;
      setPrograms(progsData || []);

      const { data: logsData, error: logsErr } = await supabase
        .from("workout_logs")
        .select("id, program_id, completed_at, created_at, coach_reviewed")
        .eq("user_id", user.id);

      if (logsErr) throw logsErr;
      setWorkoutLogs(logsData || []);

    } catch (err) {
      console.error("Erreur chargement espace client :", err);
    } finally {
      setLoading(false);
    }
  };

  const removeFreeSession = async (programId) => {
    if (!window.confirm("Supprimer cette séance libre ? Cette action est définitive.")) return;
    const { error } = await supabase.from("programs").delete().eq("id", programId).eq("user_id", userProfile?.id);
    if (error) { window.alert("La séance n’a pas pu être supprimée."); return; }
    setPrograms((items) => items.filter((item) => item.id !== programId));
    setWorkoutLogs((items) => items.filter((item) => item.program_id !== programId));
  };

  const calendarEvents = [
    ...programs.filter((program) => program.scheduled_at && !workoutLogs.some((log) => log.program_id === program.id)).map((program) => ({
      id: `program-${program.id}`,
      programId: program.id,
      title: program.title,
      date: program.scheduled_at,
      kind: "assigned",
      exercises: program.exercises || [],
      label: "Séance prévue le",
      href: workoutLogs.some((log) => log.program_id === program.id)
        ? `/client/history/${program.id}`
        : `/client/workout/${program.id}`,
    })),
    ...workoutLogs.map((log) => {
      const program = programs.find((item) => item.id === log.program_id);
      return {
        id: `workout-${log.id}`,
        programId: log.program_id,
        log,
        title: program?.title || "Séance libre",
        date: log.completed_at || log.created_at,
        kind: "completed",
        coachReviewed: log.coach_reviewed,
        exercises: program?.exercises || [],
        label: "Séance réalisée le",
        href: log.program_id ? `/client/history/${log.program_id}` : "/client",
      };
    }),
  ];
  const todayKey = new Date().toLocaleDateString("sv-SE");
  const todaysProgram = programs.find((program) => program.scheduled_at && new Date(program.scheduled_at).toLocaleDateString("sv-SE") === todayKey && !workoutLogs.some((log) => log.program_id === program.id));
  const orderedPrograms = [...programs].sort((a, b) => {
    const aDate = a.scheduled_at ? new Date(a.scheduled_at).getTime() : Number.POSITIVE_INFINITY;
    const bDate = b.scheduled_at ? new Date(b.scheduled_at).getTime() : Number.POSITIVE_INFINITY;
    return aDate - bDate || new Date(b.created_at) - new Date(a.created_at);
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans p-4 sm:p-6 max-w-4xl mx-auto pb-24">
      {/* En-tête Profil Client avec bouton d'accès au Profil */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl mb-8 flex items-center justify-between">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 bg-amber-400/10 px-2.5 py-1 rounded-full border border-amber-400/20">
            Espace Élève
          </span>
          <h1 className="text-2xl font-black text-white mt-2">
            Bonjour, {userProfile?.full_name || "Sportif"} 👋
          </h1>
          {todaysProgram && <Link href={`/client/workout/${todaysProgram.id}`} className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-gradient-to-r from-amber-400/15 to-orange-400/5 px-4 py-3 hover:border-amber-300"><span><span className="block text-[10px] font-black uppercase tracking-wider text-amber-300">Votre séance du jour</span><span className="mt-1 block text-sm font-bold text-white">{todaysProgram.title}</span></span><ChevronRight className="h-5 w-5 shrink-0 text-amber-300" /></Link>}
          <p className="text-xs text-slate-400 mt-1">
            Retrouvez vos séances et suivez vos progrès d'entraînement.
          </p>
        </div>

        {/* Bouton d'accès au profil */}
        <Link
          href="/client/profile"
          className="bg-slate-950 hover:bg-slate-800 border border-slate-800 text-amber-400 p-3 rounded-xl transition-all shadow-md flex items-center justify-center cursor-pointer"
          title="Mon profil"
        >
          <User className="w-5 h-5" />
        </Link>
      </div>

      {/* Section des Séances */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
            <Dumbbell className="w-4 h-4 text-amber-400" />
            <span>Vos séances d'entraînement ({programs.length})</span>
          </h2>
          <SessionViewToggle view={sessionView} onChange={setSessionView} />
          <Link href="/client/create" className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"><Plus className="h-4 w-4" />Ajouter une séance libre</Link>
        </div>

        {programs.length === 0 && sessionView === "list" ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-400 text-xs">
            Aucun programme assigné pour le moment. Votre coach prépare votre séance !
          </div>
        ) : (
          sessionView === "calendar" ? (
            <>
              {programs.length === 0 && workoutLogs.length === 0 && <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-xs text-slate-400">Aucun programme assigné pour le moment. Votre coach prépare votre séance !</div>}
              <SessionCalendar events={calendarEvents} />
            </>
          ) : <div className="space-y-4">
            {orderedPrograms.map((prog) => {
              const programLogs = workoutLogs.filter((l) => l.program_id === prog.id);
              const isDone = programLogs.length > 0;
              const exercisesList = prog.exercises || [];

              const targetUrl = isDone 
                ? `/client/history/${prog.id}` 
                : `/client/workout/${prog.id}`;

              return (
                <div key={prog.id} className="block bg-slate-900 border border-slate-800 hover:border-amber-400/50 rounded-2xl p-5 shadow-md transition-all group space-y-3">
                <Link href={targetUrl} className="block space-y-3">
                  <div className="flex justify-between items-start gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-bold text-white group-hover:text-amber-400 transition-colors">
                          {prog.title}
                        </h3>

                        {isDone ? (
                          <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 px-2.5 py-0.5 rounded-full border border-emerald-500/30 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Réalisée ({programLogs.length})
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-400/10 text-amber-400 px-2.5 py-0.5 rounded-full border border-amber-400/20 flex items-center gap-1">
                            <Clock className="w-3 h-3" /> À faire
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {exercisesList.length} exercice{exercisesList.length > 1 ? "s" : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <ChevronRight className="w-5 h-5 text-slate-600 group-hover:text-amber-400 group-hover:translate-x-1 transition-all" />
                    </div>
                  </div>

                  {exercisesList.length > 0 && (
                    <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-3 space-y-1.5">
                      <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider block mb-1">
                        Exercices au programme :
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {exercisesList.map((exo) => (
                          <span
                            key={exo.id}
                            className="text-[11px] bg-slate-900 border border-slate-800 text-slate-300 px-2.5 py-1 rounded-lg"
                          >
                            <strong className="text-white">{exo.name}</strong> {exercisesList.filter((item) => item.order_index === exo.order_index).length > 1 && <span className="rounded bg-amber-400/10 px-1 text-[9px] font-black text-amber-300">Superset</span>} 
                            {exo.sets && exo.reps && (
                              <span className="text-slate-500 ml-1">({exo.sets}x{exo.reps})</span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </Link>
                {programLogs.map((log) => <Link key={log.id} href={`/client/history/${prog.id}/export?log=${log.id}`} className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-[10px] font-bold text-slate-300 hover:border-amber-400/50 hover:text-amber-300"><Download className="h-3 w-3" />PDF · {new Date(log.completed_at || log.created_at).toLocaleDateString("fr-FR")}</Link>)}
                {!isDone && <Link href={`/client/history/${prog.id}/export`} className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-[10px] font-bold text-slate-300 hover:border-amber-400/50 hover:text-amber-300"><Download className="h-3 w-3" />Exporter en PDF</Link>}
                {prog.user_id === userProfile?.id && <div className="mt-2 flex gap-2"><Link href={`/client/create?edit=${prog.id}`} className="rounded-lg border border-sky-400/30 px-2.5 py-1.5 text-[10px] font-bold text-sky-300">Modifier ma séance</Link><button type="button" onClick={() => removeFreeSession(prog.id)} className="rounded-lg border border-rose-400/30 px-2.5 py-1.5 text-[10px] font-bold text-rose-300">Supprimer</button></div>}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
