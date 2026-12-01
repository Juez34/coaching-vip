"use client";
import React, { useState, useEffect } from "react";
import { supabase } from "../../lib/supabase";
import { 
  Loader2, User, Users, ChevronRight, ShieldCheck, UserPlus 
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function CoachDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState([]);
  const [coachProfile, setCoachProfile] = useState(null);

  useEffect(() => {
    fetchCoachData();
  }, []);

  const fetchCoachData = async () => {
    try {
      setLoading(true);

      // 1. Vérification de l'utilisateur connecté
      const { data: { user }, error: authErr } = await supabase.auth.getUser();
      if (authErr || !user) {
        router.replace("/login");
        return;
      }

      // 2. Profil du coach
      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();
      setCoachProfile(profile);

      // 3. Récupération des élèves assignés au coach via la table student_coaches
      const [{ data: assignments, error: assignErr }, { data: offlineStudents, error: offlineErr }] = await Promise.all([
        supabase.from("student_coaches").select("student_id").eq("coach_id", user.id),
        supabase.from("coach_clients").select("id, full_name, email, created_at").eq("coach_id", user.id).order("full_name", { ascending: true }),
      ]);

      if (assignErr) throw assignErr;
      if (offlineErr) throw offlineErr;

      const studentIds = (assignments || []).map((a) => a.student_id);

      if (studentIds.length > 0) {
        // 4. Récupération des profils des élèves
        const { data: studentProfiles, error: studErr } = await supabase
          .from("profiles")
          .select("*")
          .in("id", studentIds)
          .order("full_name", { ascending: true });

        if (studErr) throw studErr;
        setStudents([...(studentProfiles || []), ...(offlineStudents || []).map((student) => ({ ...student, is_offline: true }))]);
      } else {
        setStudents((offlineStudents || []).map((student) => ({ ...student, is_offline: true })));
      }
    } catch (err) {
      console.error("Erreur de chargement du dashboard coach :", err);
    } finally {
      setLoading(false);
    }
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
      {/* En-tête Coach */}
      <div className="mb-7 flex flex-col items-start justify-between gap-4 overflow-hidden vip-hero rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 p-6 shadow-2xl shadow-black/20 sm:flex-row sm:items-center sm:p-8">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 bg-amber-400/10 px-2.5 py-1 rounded-full border border-amber-400/20 flex items-center gap-1.5 w-fit">
            <ShieldCheck className="w-3.5 h-3.5" /> Espace Coach
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-white mt-2">
            Bonjour, {coachProfile?.full_name || "Coach"}
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Gère tes élèves et leurs programmes d'entraînement.
          </p>
        </div>

      </div>

      {/* Liste des Élèves */}
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/50 p-3 sm:p-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
          <Users className="w-4 h-4 text-amber-400" />
          <span>Mes Élèves ({students.length})</span>
        </h2>
        <Link href="/coach/settings/movements" className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-xs font-bold text-slate-200 hover:border-amber-400/50 hover:text-amber-300">Catalogue de suivi</Link>
        <Link href="/coach/students/new" className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300"><UserPlus className="h-4 w-4" />Ajouter un élève sans compte</Link>
        </div>

        {students.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-400 text-xs">
            Aucun élève ne t'est attribué pour le moment.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {students.map((student) => (
              <Link
                key={student.id}
                href={`/coach/students/${student.id}`}
                className="group block rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 to-slate-950 p-5 shadow-lg shadow-black/10 transition-all hover:-translate-y-0.5 hover:border-amber-400/40 hover:shadow-amber-400/5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-amber-400 font-bold text-sm">
                      {student.full_name ? student.full_name.charAt(0).toUpperCase() : "E"}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white group-hover:text-amber-400 transition-colors">
                        {student.full_name || "Élève sans nom"}
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        {student.email || "Pas d'email"}
                      </p>
                      {student.is_offline && <span className="mt-1 inline-block rounded-full border border-sky-400/20 bg-sky-400/5 px-2 py-0.5 text-[9px] font-bold uppercase text-sky-300">Suivi coach · sans compte</span>}
                    </div>
                  </div>

                  <ChevronRight className="w-5 h-5 text-slate-600 group-hover:text-amber-400 group-hover:translate-x-1 transition-all" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
