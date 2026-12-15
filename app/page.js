"use client";
import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { ArrowRight, Dumbbell, Loader2, Shield, Users, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import AuthPanel from "../components/AuthPanel";

export default function Home() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const checkUser = async () => {
      try {
        const queryParams = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
        const isPasswordRecovery = queryParams.has("code")
          || queryParams.get("type") === "recovery"
          || hashParams.get("type") === "recovery"
          || queryParams.has("error_description")
          || hashParams.has("error_description");
        if (isPasswordRecovery) {
          router.replace(`/reset-password${window.location.search}${window.location.hash}`);
          return;
        }

        const { data: { user } } = await supabase.auth.getUser();
        if (!active) return;
        if (user) {
          const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
          if (!active) return;
          const role = profile?.role || "client";
          router.replace(role === "admin" ? "/admin" : role === "coach" ? "/coach" : "/client");
          return;
        }
        setLoading(false);
      } catch (err) {
        console.error("Erreur de vérification de session :", err);
        if (active) setLoading(false);
      }
    };
    checkUser();
    return () => { active = false; };
  }, [router]);

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100"><Loader2 className="h-8 w-8 animate-spin text-[#e68c6b]" /></div>;

  return (
    <main className="vip-homepage relative isolate min-h-screen overflow-hidden bg-[#080b13] text-slate-100">
      <div className="pointer-events-none absolute inset-0 bg-[url('/coach-home.webp')] bg-cover bg-[65%_top] opacity-45 sm:opacity-55" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(5,9,17,.98)_0%,rgba(5,9,17,.83)_42%,rgba(5,9,17,.35)_100%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(5,9,17,.12)_0%,rgba(5,9,17,.34)_34%,rgba(5,9,17,.9)_58%,#080b13_100%)]" />
      <div className="relative mx-auto flex min-h-screen max-w-7xl flex-col px-5 sm:px-8">
        <header className="flex items-center gap-3 border-b border-white/10 py-3 sm:py-4">
          <img src="/logo.webp" alt="" className="h-14 w-[4.5rem] object-contain sm:h-16 sm:w-20" />
          <span className="text-xl font-black tracking-wide text-white sm:text-2xl">COACHING <span className="text-[#f0a17e]">VIP</span></span>
        </header>

        <section className="flex min-h-[350px] flex-1 items-center py-10 sm:min-h-[420px] sm:py-14 lg:min-h-[455px]">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#e68c6b]/45 bg-[#e68c6b]/10 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#ffc0a6]">
              <Dumbbell className="h-3.5 w-3.5" /> Coaching sportif personnalisé
            </span>
            <h1 className="mt-5 max-w-xl text-4xl font-black leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">Progressez, séance après séance.</h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-slate-200 sm:text-lg">Des entraînements personnalisés, un suivi clair et vos progrès partagés avec votre coach.</p>
            <div className="mt-7 flex flex-wrap gap-2.5">
              {[
                { icon: Users, text: "Un espace pour chaque profil" },
                { icon: Zap, text: "Séances et résultats au même endroit" },
                { icon: Shield, text: "Un suivi partagé avec votre coach" },
              ].map(({ icon: Icon, text }) => <div key={text} className="flex items-center gap-2 rounded-xl border border-white/10 bg-slate-950/55 px-3 py-2 text-xs font-medium text-slate-200 backdrop-blur-sm"><Icon className="h-4 w-4 text-[#f0a17e]" />{text}</div>)}
            </div>
            <p className="mt-6 text-sm font-medium text-slate-300">Deux espaces, un suivi partagé : coach et élève.</p>
          </div>
        </section>

        <section id="connexion" className="relative z-10 scroll-mt-6 pb-9">
          <AuthPanel embedded />
        </section>

        <footer className="border-t border-white/10 py-4 text-center text-xs text-slate-400">© Coaching VIP — La progression se construit ensemble.</footer>
      </div>
    </main>
  );
}
