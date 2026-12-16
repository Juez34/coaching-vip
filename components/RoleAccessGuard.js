"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { supabase } from "../lib/supabase";

const roleHome = (role) => {
  if (role === "admin") return "/admin";
  if (role === "coach") return "/coach";
  return "/client";
};

export default function RoleAccessGuard({ expectedRole, children }) {
  const router = useRouter();
  const [state, setState] = useState("checking");
  const verifiedUser = useRef(null);

  useEffect(() => {
    let active = true;
    let generation = 0;
    let scheduled;
    verifiedUser.current = null;

    const verify = async () => {
      const current = ++generation;
      const isCurrent = () => active && current === generation;
      if (!verifiedUser.current) setState("checking");
      try {
        const { data: { user } = {}, error } = await supabase.auth.getUser();
        if (!isCurrent()) return;
        if (error || !user) {
          const { data: { session } = {} } = await supabase.auth.getSession();
          if (!isCurrent()) return;
          if (!session) {
            verifiedUser.current = null;
            router.replace("/");
          } else if (verifiedUser.current !== session.user.id) {
            setState("error");
          }
          return;
        }
        if (verifiedUser.current === user.id) return;

        const { data: profile, error: profileError } = await supabase
          .from("profiles").select("role").eq("id", user.id).maybeSingle();
        if (!isCurrent()) return;
        if (profileError || !profile?.role) {
          if (!verifiedUser.current) setState("error");
          return;
        }
        if (profile.role !== expectedRole) {
          verifiedUser.current = null;
          setState("checking");
          router.replace(roleHome(profile.role));
          return;
        }
        verifiedUser.current = user.id;
        setState("ready");
      } catch {
        if (isCurrent() && !verifiedUser.current) setState("error");
      }
    };

    verify();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        generation += 1;
        verifiedUser.current = null;
        setState("checking");
        router.replace("/");
      } else if ((event === "SIGNED_IN" || event === "USER_UPDATED") &&
        session?.user?.id && session.user.id !== verifiedUser.current) {
        if (verifiedUser.current) {
          generation += 1;
          verifiedUser.current = null;
          setState("checking");
        }
        clearTimeout(scheduled);
        scheduled = window.setTimeout(verify, 0);
      }
    });

    return () => {
      active = false;
      generation += 1;
      clearTimeout(scheduled);
      subscription.unsubscribe();
    };
  }, [expectedRole, router]);

  // Keep the mounted page intact when the browser switches tabs or refreshes a token.
  if (state === "ready") return children;

  return (
    <main className="flex min-h-[50vh] items-center justify-center bg-slate-950 px-4 text-slate-100">
      {state === "checking" ? (
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" aria-label="Vérification du profil" />
      ) : (
        <div className="max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-5 text-center">
          <p className="font-semibold text-white">Impossible de vérifier ton profil.</p>
          <p className="mt-2 text-sm text-slate-400">Vérifie ta connexion puis réessaie.</p>
          <button type="button" onClick={() => router.replace("/")} className="mt-4 rounded-xl bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950">
            Aller à la connexion
          </button>
        </div>
      )}
    </main>
  );
}
