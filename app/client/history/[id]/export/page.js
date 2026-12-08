"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { supabase } from "../../../../../lib/supabase";
import WorkoutExportDocument from "../../../../../components/WorkoutExportDocument";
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

  if (state.loading) return <div className="min-h-screen bg-slate-950 flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-amber-400" /></div>;
  if (state.error || !state.program) return <main className="min-h-screen bg-slate-950 p-6 text-sm text-rose-300">{state.error || "Séance introuvable."}</main>;

  const { program, profile, log } = state;
  return <WorkoutExportDocument program={program} student={profile} workoutLog={log} filename={filename} backHref={log ? `/client/history/${programId}` : "/client"} exportLabel="Imprimer / enregistrer en PDF" />;
}
