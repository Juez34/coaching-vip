"use client";
import React, { useState, useEffect } from "react";
import { supabase } from "../../lib/supabase";
import { 
  Dumbbell, Play, CheckCircle2, Clock, Loader2, ChevronRight, User, Plus, Download, MessageCircle, Pencil, Trash2
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SessionCalendar, { SessionViewToggle } from "../../components/SessionCalendar";
import { getExerciseFormat, parseTabataDetails } from "../../lib/exerciseFormat";
import { getWhatsAppUrl } from "../../lib/whatsapp";

export default function ClientDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [userProfile, setUserProfile] = useState(null);
  const [coaches, setCoaches] = useState([]);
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

      const { data: coachLinks } = await supabase.from("student_coaches").select("coach_id").eq("student_id", user.id);
      const coachIds = [...new Set((coachLinks || []).map((link) => link.coach_id).filter(Boolean))];
      if (coachIds.length) {
        const { data: coachProfiles } = await supabase.from("profiles").select("id, full_name, phone").in("id", coachIds);
        setCoaches(coachProfiles || []);
      } else {
        setCoaches([]);
      }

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
    if (!window.confirm("Supprimer cette séance libre ? Son historique et ses résultats seront aussi effacés.")) return;
    const { error } = await supabase.from("programs").delete().eq("id", programId).eq("user_id", userProfile?.id);
    if (error) { window.alert("La séance n’a pas pu être supprimée."); return; }
    setPrograms((items) => items.filter((item) => item.id !== programId));
    setWorkoutLogs((items) => items.filter((item) => item.program_id !== programId));
  };

  const calendarEvents = [
    ...programs.filter((program) => program.scheduled_at && !workoutLogs.some((log) => log.program_id === program.id)).map((program) => {
      const isFreeSession = program.user_id === userProfile?.id;
      return {
        id: `program-${program.id}`,
        programId: program.id,
        title: program.title,
        date: program.scheduled_at,
        kind: "assigned",
        exercises: program.exercises || [],
        canDelete: isFreeSession,
        editHref: isFreeSession ? `/client/create?edit=${program.id}` : null,
        label: "Séance prévue le",
        href: `/client/workout/${program.id}`,
      };
    }),
    ...workoutLogs.map((log) => {
      const program = programs.find((item) => item.id === log.program_id);
      const isFreeSession = program?.user_id === userProfile?.id;
      return {
        id: `workout-${log.id}`,
        programId: log.program_id,
        log,
        title: program?.title || "Séance libre",
        date: log.completed_at || log.created_at,
        kind: "completed",
        coachReviewed: log.coach_reviewed,
        exercises: program?.exercises || [],
        canDelete: Boolean(isFreeSession),
        editHref: isFreeSession ? `/client/create?edit=${program.id}` : null,
        label: "Séance réalisée le",
        href: log.program_id ? `/client/history/${log.program_id}` : "/client",
      };
    }),
  ];
  const handleCalendarDelete = (event, sessionEvent) => {
    event.preventDefault();
    event.stopPropagation();
    removeFreeSession(sessionEvent.programId);
  };
  const todayKey = new Date().toLocaleDateString("sv-SE");
  const todaysProgram = programs.find((program) => program.scheduled_at && new Date(program.scheduled_at).toLocaleDateString("sv-SE") === todayKey && !workoutLogs.some((log) => log.program_id === program.id));
  const orderedPrograms = [...programs].sort((a, b) => {
    const aDate = a.scheduled_at ? new Date(a.scheduled_at).getTime() : Number.POSITIVE_INFINITY;
    const bDate = b.scheduled_at ? new Date(b.scheduled_at).getTime() : Number.POSITIVE_INFINITY;
    return aDate - bDate || new Date(b.created_at) - new Date(a.created_at);
  });

  const sessionsToolbar = (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <h2 className="flex items-center gap-2 text-sm font-bold text-white sm:text-base">
        <Dumbbell className="h-4 w-4 text-amber-400" />
        <span>Mes entraînements</span>
      </h2>
      <div className="flex flex-wrap items-center gap-2">
        <SessionViewToggle view={sessionView} onChange={setSessionView} />
        <Link href="/client/create" className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300"><Plus className="h-4 w-4" />Séance libre</Link>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
      </div>
    );
  }

  return (
    <div className="vip-dashboard min-h-screen bg-transparent text-slate-100 font-sans p-4 sm:p-6 max-w-6xl mx-auto pb-24">
      {/* En-tête Profil Client avec bouton d'accès au Profil */}
      <div className="relative mb-5 overflow-hidden vip-hero vip-welcome-hero rounded-3xl border border-slate-800 p-4 shadow-2xl shadow-black/20 sm:p-7">
        <div className="vip-welcome-image" aria-hidden="true" />
        <div className="relative z-10 w-full pr-11">
          <h1 className="text-2xl font-black text-white sm:text-3xl">
            Bonjour, {userProfile?.full_name || "Sportif"} 👋
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Prêt pour votre prochaine séance ?
          </p>
          {todaysProgram && <Link href={`/client/workout/${todaysProgram.id}`} className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-amber-400/35 bg-slate-950/55 px-4 py-3 shadow-lg shadow-black/10 transition hover:border-amber-300"><span><span className="block text-[10px] font-black uppercase tracking-wider text-amber-300">Votre séance du jour</span><span className="mt-1 block text-sm font-bold text-white">{todaysProgram.title}</span></span><ChevronRight className="h-5 w-5 shrink-0 text-amber-300" /></Link>}
        </div>
        <Link
          href="/client/profile"
          className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-slate-950/45 text-amber-300 shadow-lg backdrop-blur transition hover:border-amber-300/50 hover:bg-slate-950/70"
          title="Mon profil"
          aria-label="Mon profil"
        >
          <User className="h-4 w-4" />
        </Link>
      </div>

      {coaches.length > 0 && <section aria-label="Contacter mes coachs" className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-3 shadow-lg shadow-black/10">
        <span className="mr-1 text-xs font-bold text-slate-300">Mes coachs</span>
        {coaches.map((coach) => <div key={coach.id} className="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-950/60 px-3 py-2">
          <span className="text-xs font-semibold text-white">{coach.full_name || "Coach"}</span>
          {getWhatsAppUrl(coach.phone) && <a href={getWhatsAppUrl(coach.phone)} target="_blank" rel="noreferrer" aria-label={`Contacter ${coach.full_name || "le coach"} sur WhatsApp`} className="inline-flex items-center gap-1 rounded-lg bg-emerald-400/10 px-2 py-1 text-[10px] font-bold text-emerald-300 hover:bg-emerald-400/20"><MessageCircle className="h-3.5 w-3.5" />WhatsApp</a>}
        </div>)}
      </section>}

      {/* Section des Séances */}
      <div className="space-y-5">
        {sessionView === "list" && <div className="vip-calendar-shell rounded-2xl border border-slate-800 p-3 sm:p-5">{sessionsToolbar}</div>}

        {programs.length === 0 && sessionView === "list" ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-400 text-xs">
            Aucun programme assigné pour le moment. Votre coach prépare votre séance !
          </div>
        ) : (
          sessionView === "calendar" ? (
            <>
              {programs.length === 0 && workoutLogs.length === 0 && <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-xs text-slate-400">Aucun programme assigné pour le moment. Votre coach prépare votre séance !</div>}
              <SessionCalendar events={calendarEvents} onDelete={handleCalendarDelete} toolbar={sessionsToolbar} />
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
                <div key={prog.id} className="block rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 to-slate-950 p-5 shadow-lg shadow-black/10 transition-all group space-y-3 hover:-translate-y-0.5 hover:border-amber-400/40 hover:shadow-amber-400/5">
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
                            className={`text-[11px] border px-2.5 py-1 rounded-lg ${getExerciseFormat(exo.name) === "warmup" ? "border-cyan-400/30 bg-cyan-500/10 text-cyan-100" : getExerciseFormat(exo.name) === "wod" ? "border-orange-400/30 bg-orange-500/10 text-orange-100" : getExerciseFormat(exo.name) === "tabata" ? "border-fuchsia-400/30 bg-fuchsia-500/10 text-fuchsia-100" : exercisesList.filter((item) => item.order_index === exo.order_index).length > 1 ? "border-violet-400/30 bg-violet-500/10 text-violet-100" : "border-blue-400/30 bg-blue-500/10 text-blue-100"}`}
                          >
                            <strong className="text-white">{exo.name}</strong>{["warmup","wod","tabata"].includes(getExerciseFormat(exo.name)) && <span className="ml-1 font-black uppercase">{getExerciseFormat(exo.name) === "warmup" ? "Échauffement" : getExerciseFormat(exo.name) === "wod" ? "WOD" : "Tabata"}</span>} {exercisesList.filter((item) => item.order_index === exo.order_index).length > 1 && <span className="rounded bg-amber-400/10 px-1 text-[9px] font-black text-amber-300">Superset</span>} 
                            {getExerciseFormat(exo.name) === "tabata" ? <span className="ml-1 text-slate-400">({parseTabataDetails(exo.reps).work}s/{parseTabataDetails(exo.reps).rest}s · {exo.sets} tours)</span> : exo.sets && exo.reps && <span className="text-slate-500 ml-1">({exo.sets}x{exo.reps})</span>}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </Link>
                {programLogs.map((log) => <Link key={log.id} href={`/client/history/${prog.id}/export?log=${log.id}`} className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-[10px] font-bold text-slate-300 hover:border-amber-400/50 hover:text-amber-300"><Download className="h-3 w-3" />PDF · {new Date(log.completed_at || log.created_at).toLocaleDateString("fr-FR")}</Link>)}
                {!isDone && <Link href={`/client/history/${prog.id}/export`} className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-[10px] font-bold text-slate-300 hover:border-amber-400/50 hover:text-amber-300"><Download className="h-3 w-3" />Exporter en PDF</Link>}
                {prog.user_id === userProfile?.id && <div className="mt-2 flex gap-2"><Link href={`/client/create?edit=${prog.id}`} title="Modifier ma séance" aria-label="Modifier ma séance" className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-sky-400/30 text-sky-300 hover:bg-sky-400/10"><Pencil className="h-3.5 w-3.5" /></Link><button type="button" onClick={() => removeFreeSession(prog.id)} title="Supprimer ma séance" aria-label="Supprimer ma séance" className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-400/30 text-rose-300 hover:bg-rose-400/10"><Trash2 className="h-3.5 w-3.5" /></button></div>}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
