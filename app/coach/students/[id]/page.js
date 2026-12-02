"use client";
import React, { useState, useEffect } from "react";
import { supabase } from "../../../../lib/supabase";
import { getExerciseFormat, parseTabataDetails } from "../../../../lib/exerciseFormat";
import { 
  ArrowLeft, Loader2, Dumbbell, Plus, Trash2, Pencil, Copy, Download, TrendingUp,
  CheckCircle2, Clock, AlertCircle, ChevronRight, Mail, Send, Save, Phone, MessageCircle 
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import SessionCalendar, { SessionViewToggle } from "../../../../components/SessionCalendar";
import { getPersonalRecord, PERSONAL_RECORD_EXERCISES, hasPersonalRecord } from "../../../../lib/personalRecords";
import { localDateKey } from "../../../../lib/sessionCalendar";
import { isValidInternationalPhone, normalizeInternationalPhone } from "../../../../lib/whatsapp";
import { getWhatsAppUrl } from "../../../../lib/whatsapp";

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
  const [emailDraft, setEmailDraft] = useState("");
  const [phoneDraft, setPhoneDraft] = useState("+33");
  const [savingEmail, setSavingEmail] = useState(false);
  const [sendingInvite, setSendingInvite] = useState(false);
  const [contactNotice, setContactNotice] = useState("");

  async function fetchStudentDetails() {
    try {
      setLoading(true);

      // 1. Profil élève
      const { data: accountStudent, error: studentErr } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", studentId)
        .maybeSingle();

      if (studentErr) throw studentErr;
      let studentData = accountStudent;
      if (!studentData) {
        const { data: offlineStudent, error: offlineErr } = await supabase.from("coach_clients").select("*").eq("id", studentId).single();
        if (offlineErr) throw offlineErr;
        studentData = { ...offlineStudent, is_offline: !offlineStudent.linked_user_id, is_offline_client: true, personal_records: {} };
      }
      setStudent(studentData);
      setEmailDraft(studentData.email || "");
      setPhoneDraft(studentData.phone || "+33");

      // 2. Programmes attribués avec aperçu des exercices
      const { data: progData, error: progErr } = await supabase
        .from("programs")
        .select("*, exercises(id, name, sets, reps, order_index)")
        .or(`student_id.eq.${studentData.linked_user_id || studentId},user_id.eq.${studentData.linked_user_id || studentId},coach_client_id.eq.${studentId}`)
        .order("created_at", { ascending: false });

      if (progErr) throw progErr;
      setPrograms(progData || []);

      // 3. Logs de l'élève pour connaître les réalisations et l'état de révision
      const logUserId = studentData.is_offline_client ? studentData.linked_user_id : studentId;
      const { data: logsData, error: logsErr } = logUserId
        ? await supabase.from("workout_logs").select("*").eq("user_id", logUserId).order("created_at", { ascending: false })
        : { data: [], error: null };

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
    ...programs.filter((program) => program.scheduled_at && !logs.some((log) => log.program_id === program.id)).map((program) => {
      const coachOwnsProgram = !program.user_id && Boolean(program.coach_id || program.coach_client_id);
      const studentOwnsProgram = Boolean(program.user_id && program.user_id === (student?.linked_user_id || student?.id || studentId));
      const coachCanManage = coachOwnsProgram || studentOwnsProgram;
      return {
        id: `program-${program.id}`,
        title: program.title,
        date: program.scheduled_at,
        kind: "assigned",
        programId: program.id,
        studentId,
        exercises: program.exercises || [],
        canDelete: coachCanManage,
        editHref: coachCanManage ? `/coach/programs/${program.id}/edit` : null,
        label: "Séance prévue le",
        href: `/coach/programs/${program.id}/edit`,
      };
    }),
    ...logs.map((log) => {
      const program = programs.find((item) => item.id === log.program_id);
      const coachOwnsProgram = program && !program.user_id && Boolean(program.coach_id || program.coach_client_id);
      const studentOwnsProgram = Boolean(program?.user_id && program.user_id === (student?.linked_user_id || student?.id || studentId));
      return {
        id: `workout-${log.id}`,
        title: program?.title || "Séance libre",
        date: log.completed_at || log.created_at,
        kind: "completed",
        programId: log.program_id,
        studentId,
        exercises: program?.exercises || [],
        canDelete: Boolean(coachOwnsProgram || studentOwnsProgram),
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

  const sessionsToolbar = (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <h2 className="flex items-center gap-2 text-sm font-bold text-white sm:text-base">
        <Dumbbell className="h-4 w-4 text-amber-400" />
        <span>Séances attribuées</span>
        <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] text-slate-300">{programs.length}</span>
      </h2>
      <SessionViewToggle view={sessionView} onChange={setSessionView} />
    </div>
  );

  const handleDeleteProgram = async (e, programId) => {
    e.preventDefault();
    e.stopPropagation(); // Évite de déclencher la redirection de la carte

    const sessionLogs = logs.filter((log) => log.program_id === programId);
    const confirmation = sessionLogs.length
      ? "Cette séance a déjà des résultats. La supprimer effacera aussi son historique de réalisation. Continuer ?"
      : "Supprimer définitivement cette séance ?";
    if (!window.confirm(confirmation)) return;

    try {
      const { error } = await supabase
        .from("programs")
        .delete()
        .eq("id", programId);

      if (error) throw error;
      setPrograms((prev) => prev.filter((p) => p.id !== programId));
      setLogs((prev) => prev.filter((log) => log.program_id !== programId));
    } catch (err) {
      console.error("Erreur suppression séance :", err);
      alert("Impossible de supprimer cette séance.");
    }
  };

  const handleCalendarDelete = (event, sessionEvent) => handleDeleteProgram(event, sessionEvent.programId);

  const handleDuplicateSession = (event) => {
    const date = localDateKey(event.date);
    const query = new URLSearchParams({ source: String(event.programId), [student?.is_offline_client ? "client" : "student"]: studentId });
    if (date) query.set("date", date);
    router.push(`/coach/new-program?${query.toString()}`);
  };

  const handleSaveContactEmail = async () => {
    if (!isValidInternationalPhone(phoneDraft)) { setContactNotice("Le numéro doit commencer par + et l’indicatif du pays, par exemple +33 6 12 34 56 78."); return; }
    setSavingEmail(true);
    setContactNotice("");
    try {
      const { error } = await supabase.from("coach_clients").update({ email: emailDraft.trim().toLowerCase() || null, phone: normalizeInternationalPhone(phoneDraft) || null }).eq("id", studentId);
      if (error) throw error;
      setStudent((current) => ({ ...current, email: emailDraft.trim().toLowerCase() || null, phone: normalizeInternationalPhone(phoneDraft) || null }));
      setPhoneDraft(normalizeInternationalPhone(phoneDraft));
      setContactNotice("Coordonnées enregistrées.");
    } catch (error) {
      setContactNotice(error.message || "Impossible d’enregistrer l’adresse e-mail.");
    } finally { setSavingEmail(false); }
  };

  const handleSendActivation = async () => {
    setSendingInvite(true);
    setContactNotice("");
    const { data, error } = await supabase.functions.invoke("invite-offline-student", { body: { client_id: studentId } });
    if (error || data?.error) {
      setContactNotice(data?.error || error.message || "L’invitation n’a pas pu être envoyée.");
    } else {
      setStudent((current) => ({ ...current, is_offline: false, linked_user_id: data.user_id }));
      setContactNotice(data.message || "Le lien d’activation a été envoyé.");
    }
    setSendingInvite(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
      </div>
    );
  }

  return (
    <div className="vip-dashboard min-h-screen bg-transparent text-slate-100 font-sans p-4 sm:p-6 max-w-6xl mx-auto pb-24">
      {/* Bouton Retour */}
      <Link
        href="/coach"
        className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-amber-400 mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Retour à la liste des élèves</span>
      </Link>

      {/* En-tête Profil Élève */}
      <div className="relative mb-7 flex flex-col items-start justify-between gap-4 overflow-hidden vip-hero vip-welcome-hero rounded-3xl border border-slate-800 p-5 shadow-2xl shadow-black/20 sm:flex-row sm:items-center sm:p-7">
        <div className="vip-welcome-image" aria-hidden="true" />
        <div className="relative z-10 flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-amber-400 font-black text-xl">
            {student?.full_name ? student.full_name.charAt(0).toUpperCase() : "E"}
          </div>
          <div>
            <h1 className="text-2xl font-black text-white">
              {student?.full_name || "Élève sans nom"}
            </h1>
            <p className="text-xs text-slate-400">{student?.email || "Pas d'email"}</p>
            {getWhatsAppUrl(student?.phone) && <a href={getWhatsAppUrl(student.phone)} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 rounded-md text-[11px] font-bold text-emerald-300 hover:text-emerald-200"><MessageCircle className="h-3.5 w-3.5" />Contacter sur WhatsApp</a>}
            {student?.is_offline_client && <span className="mt-1 inline-flex rounded-full border border-sky-400/20 bg-sky-400/5 px-2 py-0.5 text-[9px] font-bold uppercase text-sky-300">{student.is_offline ? "Dossier sans compte" : "Compte activé"}</span>}
            {student?.is_offline_client && <div className="mt-3 flex max-w-xl flex-wrap items-center gap-2">
              <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"><Mail className="h-3.5 w-3.5 shrink-0 text-slate-500" /><input type="email" value={emailDraft} onChange={(event) => setEmailDraft(event.target.value)} disabled={!student.is_offline} placeholder="E-mail de l’élève" className="min-w-0 flex-1 bg-transparent text-xs text-white outline-none disabled:text-slate-400" /></label>
              <label className="flex min-w-[180px] flex-1 items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"><Phone className="h-3.5 w-3.5 shrink-0 text-slate-500" /><input type="tel" value={phoneDraft} onChange={(event) => setPhoneDraft(event.target.value)} disabled={!student.is_offline} placeholder="+33 6 12 34 56 78" pattern="[+][1-9][0-9 .()-]{7,22}" title="Indicatif du pays obligatoire, par exemple +33 6 12 34 56 78" className="min-w-0 flex-1 bg-transparent text-xs text-white outline-none disabled:text-slate-400" /></label>
              {student.is_offline && <button type="button" onClick={handleSaveContactEmail} disabled={savingEmail} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-[10px] font-bold text-slate-200 hover:border-amber-400/40 disabled:opacity-50"><Save className="h-3.5 w-3.5" />Enregistrer</button>}
              {student.is_offline && <button type="button" onClick={handleSendActivation} disabled={sendingInvite || !student.email} title={!student.email ? "Enregistrez d’abord une adresse e-mail" : "Envoyer le lien d’activation"} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-2 text-[10px] font-black text-slate-950 hover:bg-amber-300 disabled:opacity-40">{sendingInvite ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}Envoyer le lien d’activation</button>}
              {contactNotice && <p role="status" className="basis-full text-[10px] text-slate-300">{contactNotice}</p>}
            </div>}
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

        <div className="relative z-10 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <Link href={`/coach/students/${studentId}/progress`} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-200 hover:border-amber-400/40 hover:text-amber-300"><TrendingUp className="h-4 w-4" />Suivi & export Calc</Link>
          <Link
            href={`/coach/new-program?${student?.is_offline_client ? "client" : "student"}=${studentId}${selectedCalendarDate ? `&date=${selectedCalendarDate}` : ""}`}
            className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold px-4 py-2.5 rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-md"
          >
            <Plus className="w-4 h-4" />
            <span>Créer une séance</span>
          </Link>
        </div>
      </div>

      {/* Section des Séances */}
      <div className="space-y-4">
        {sessionView === "list" && <div className="vip-calendar-shell rounded-2xl border border-slate-800 p-3 sm:p-5">{sessionsToolbar}</div>}

        {programs.length === 0 && sessionView === "list" ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-400 text-xs">
            Aucune séance assignée à cet élève pour le moment.
          </div>
        ) : (
          sessionView === "calendar" ? (
            <>
              {programs.length === 0 && logs.length === 0 && <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-xs text-slate-400">Aucune séance attribuée à cet élève pour le moment.</div>}
              <SessionCalendar events={calendarEvents} isCoach onSelectedDateChange={setSelectedCalendarDate} onDuplicate={handleDuplicateSession} onDelete={handleCalendarDelete} toolbar={sessionsToolbar} />
            </>
          ) : <div className="space-y-4">
            {orderedPrograms.map((prog) => {
              // Récupérer les logs liés à ce programme
              const programLogs = logs.filter((l) => l.program_id === prog.id);
              const isDone = programLogs.length > 0;
              
              // Détecter s'il existe au moins un log non révisé par le coach
              const hasUnreviewedLog = programLogs.some((l) => !l.coach_reviewed);
              const coachOwnsProgram = !prog.user_id && Boolean(prog.coach_id || prog.coach_client_id);
              const studentOwnsProgram = Boolean(prog.user_id && prog.user_id === (student?.linked_user_id || student?.id || studentId));
              const canDeleteProgram = coachOwnsProgram || studentOwnsProgram;
              const canEditProgram = !isDone && canDeleteProgram;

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

                    <div className="flex items-center gap-2">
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
                            className={`text-[11px] border px-2.5 py-1 rounded-lg ${exercisesList.filter((item) => item.order_index === exo.order_index).length > 1 ? "border-violet-400/30 bg-violet-500/10 text-violet-100" : "border-blue-400/30 bg-blue-500/10 text-blue-100"}`}
                          >
                            <strong className="text-white">{exo.name}</strong> {exercisesList.filter((item) => item.order_index === exo.order_index).length > 1 && <span className="ml-1 rounded bg-violet-400/15 px-1.5 py-0.5 text-[9px] font-black text-violet-200">Superset</span>} 
                            {getExerciseFormat(exo.name) === "tabata" ? <span className="ml-1 text-fuchsia-200">({parseTabataDetails(exo.reps).work}s/{parseTabataDetails(exo.reps).rest}s · {exo.sets} tours)</span> : exo.sets && exo.reps && <span className="text-slate-500 ml-1">({exo.sets}x{exo.reps})</span>}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </Link>
                {canDeleteProgram && <div className="flex gap-2">
                  {canEditProgram && <button type="button" onClick={() => router.push("/coach/programs/" + prog.id + "/edit")} className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-sky-400/30 text-sky-300 hover:bg-sky-400/10" title="Modifier la séance" aria-label="Modifier la séance"><Pencil className="w-4 h-4" /></button>}
                  <button type="button" onClick={(event) => handleDeleteProgram(event, prog.id)} className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-400/30 text-rose-300 hover:bg-rose-400/10" title="Supprimer la séance" aria-label="Supprimer la séance"><Trash2 className="w-4 h-4" /></button>
                </div>}
                <Link href={`/coach/new-program?source=${prog.id}&${student?.is_offline_client ? "client" : "student"}=${studentId}`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-[11px] font-bold text-slate-300 hover:border-amber-400/50 hover:text-amber-300" title="Dupliquer cette séance">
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
