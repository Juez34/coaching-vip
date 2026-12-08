"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { supabase } from "../../../../../lib/supabase";
import WorkoutExportDocument from "../../../../../components/WorkoutExportDocument";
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

  if (loading) return <div className="min-h-screen bg-slate-950 flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-amber-400" /></div>;
  if (error || !program) return <main className="min-h-screen bg-slate-950 p-6 text-sm text-rose-300">{error || "Séance introuvable."}</main>;

  return <WorkoutExportDocument program={program} student={student} workoutLog={workoutLog} filename={filename} backHref={`/coach/students/${program.coach_client_id || program.student_id || program.user_id}`} />;
}
