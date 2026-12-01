"use client";
import React, { useState, useEffect } from "react";
import { supabase } from "../../lib/supabase";
import { 
  Loader2, Users, ChevronRight, ShieldCheck, UserPlus, Search, Dumbbell, MessageCircle 
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getWhatsAppUrl } from "../../lib/whatsapp";

export default function CoachDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState([]);
  const [coachProfile, setCoachProfile] = useState(null);
  const [studentSearch, setStudentSearch] = useState("");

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
        supabase.from("coach_clients").select("id, full_name, email, phone, created_at").eq("coach_id", user.id).order("full_name", { ascending: true }),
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

  const filteredStudents = students.filter((student) => {
    const query = studentSearch.trim().toLocaleLowerCase("fr");
    if (!query) return true;
    return [student.full_name, student.email].some((value) => String(value || "").toLocaleLowerCase("fr").includes(query));
  });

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
      <div className="relative mb-7 overflow-hidden vip-hero vip-welcome-hero rounded-3xl border border-slate-800 p-5 shadow-2xl shadow-black/20 sm:p-7">
        <div className="vip-welcome-image" aria-hidden="true" />
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/20 bg-slate-950/45 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-200 backdrop-blur">
              <ShieldCheck className="h-3.5 w-3.5" /> Espace coach
            </span>
            <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">
              Bonjour, {coachProfile?.full_name || "Coach"} 👋
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              Un espace clair pour suivre vos élèves et préparer leurs séances.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/coach/students/new" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-black text-slate-950 shadow-lg shadow-amber-950/20 transition hover:bg-amber-300">
              <UserPlus className="h-4 w-4" /> Ajouter un élève
            </Link>
            <Link href="/coach/settings/movements" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/15 bg-slate-950/45 px-4 py-2.5 text-xs font-bold text-white backdrop-blur transition hover:border-amber-300/40">
              <Dumbbell className="h-4 w-4 text-amber-300" /> Catalogue
            </Link>
          </div>
        </div>
      </div>
      {/* Liste des élèves */}
      <section aria-labelledby="coach-students-heading">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="coach-students-heading" className="flex items-center gap-2 text-base font-black text-white sm:text-lg">
              <Users className="h-5 w-5 text-amber-400" />
              Mes élèves
              <span className="rounded-full border border-slate-700 bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold text-slate-300">{students.length}</span>
            </h2>
            <p className="mt-1 text-xs text-slate-500">Ouvrez un dossier pour consulter les séances et le suivi.</p>
          </div>
          <label className="flex min-h-10 w-full items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/75 px-3 text-slate-400 shadow-sm sm:max-w-xs">
            <Search className="h-4 w-4 shrink-0" />
            <input
              type="search"
              value={studentSearch}
              onChange={(event) => setStudentSearch(event.target.value)}
              placeholder="Rechercher un élève"
              aria-label="Rechercher un élève"
              className="min-w-0 flex-1 bg-transparent text-xs text-white outline-none placeholder:text-slate-500"
            />
          </label>
        </div>

        {students.length === 0 ? (
          <div className="vip-panel rounded-2xl border border-slate-800 p-8 text-center text-xs text-slate-400">
            Aucun élève n’est associé à votre espace pour le moment.
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-8 text-center text-xs text-slate-400">
            Aucun élève ne correspond à « {studentSearch} ».
          </div>
        ) : (
          <div className="vip-student-card-grid grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            {filteredStudents.map((student, cardIndex) => (
              <div
                key={student.id}
                style={{
                  "--vip-card-count": String(filteredStudents.length),
                  "--vip-card-mobile-size": `${filteredStudents.length * 100}%`,
                  "--vip-card-image-size": `200% ${Math.ceil(filteredStudents.length / 2) * 100}%`,
                  "--vip-card-image-position": `${cardIndex % 2 ? 100 : 0}% ${Math.ceil(filteredStudents.length / 2) > 1 ? (Math.floor(cardIndex / 2) / (Math.ceil(filteredStudents.length / 2) - 1)) * 100 : 0}%`,
                  "--vip-card-mobile-position": `${filteredStudents.length > 1 ? (cardIndex / (filteredStudents.length - 1)) * 100 : 0}%`,
                }}
                className="vip-student-card group rounded-2xl border border-white/15 p-4 shadow-lg shadow-black/20 transition-all hover:-translate-y-0.5 hover:border-amber-300/45 sm:p-5"
              >
                <Link href={`/coach/students/${student.id}`} className="block">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-amber-300/20 bg-slate-950/55 text-sm font-black text-amber-300 transition group-hover:bg-slate-950/70">
                        {student.full_name ? student.full_name.charAt(0).toUpperCase() : "E"}
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-bold text-white transition-colors group-hover:text-amber-300">
                          {student.full_name || "Élève sans nom"}
                        </h3>
                        <p className="mt-0.5 truncate text-[11px] text-slate-200/80">{student.email || "Pas d’adresse e-mail"}</p>
                        {student.is_offline && <span className="mt-1 inline-block rounded-full border border-sky-300/30 bg-slate-950/55 px-2 py-0.5 text-[9px] font-bold uppercase text-sky-200">Dossier coach</span>}
                      </div>
                    </div>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-slate-950/45 text-white/80 transition group-hover:border-amber-300/50 group-hover:text-amber-300" aria-hidden="true">
                      <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
                {getWhatsAppUrl(student.phone) && <a href={getWhatsAppUrl(student.phone)} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-emerald-300/35 bg-slate-950/50 px-2.5 py-1.5 text-[10px] font-bold text-emerald-200 hover:bg-emerald-400/15"><MessageCircle className="h-3.5 w-3.5" />WhatsApp</a>}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
