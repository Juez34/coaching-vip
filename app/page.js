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

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100"><Loader2 className="h-8 w-8 animate-spin text-amber-400" /></div>;
  }

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-5 text-slate-100 sm:px-6">
      <div className="mx-auto flex min-h-[calc(100vh-2.5rem)] max-w-6xl flex-col">
        <header className="flex items-center gap-3 border-b border-slate-800 pb-4">
          <img src="/logo.webp" alt="Coaching VIP" className="h-11 w-14 object-contain" />
          <span className="font-black tracking-wide text-white">COACHING <span className="text-amber-400">VIP</span></span>
        </header>

        <main className="grid flex-1 items-center gap-10 py-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
          <section className="mx-auto max-w-xl text-center lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-amber-300">
              <Dumbbell className="h-3.5 w-3.5" /> Plateforme haut de gamme
            </span>
            <h1 className="mt-5 text-3xl font-black leading-tight tracking-tight text-white sm:text-5xl">
              Le suivi sportif personnalisé, réinventé.
            </h1>
            <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-slate-400 lg:mx-0 sm:text-base">
              Connectez coaches et élèves sur une interface dédiée. Programmes sur-mesure, suivi en direct et analyse des performances.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3 text-left lg:justify-start">
              {[
                { icon: Users, text: "Un espace pour chaque profil" },
                { icon: Zap, text: "Séances et résultats au même endroit" },
                { icon: Shield, text: "Un suivi partagé avec votre coach" },
              ].map(({ icon: Icon, text }) => <div key={text} className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-300"><Icon className="h-4 w-4 text-amber-400" />{text}</div>)}
            </div>
            <a href="#connexion" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-black text-slate-950 transition hover:bg-amber-300">
              Accéder à mon espace <ArrowRight className="h-4 w-4" />
            </a>
          </section>
          <section id="connexion" className="flex justify-center scroll-mt-6">
            <AuthPanel />
          </section>
        </main>

        <footer className="border-t border-slate-800 pt-4 text-center text-xs text-slate-500">© Coaching VIP — Tous droits réservés.</footer>
      </div>
    </div>
  );
}
