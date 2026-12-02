"use client";

import { useCallback, useEffect, useState } from "react";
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

  const verifyAccess = useCallback(async () => {
    setState("checking");
    const { data: { user } = {}, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      router.replace("/login");
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile?.role) {
      setState("error");
      return;
    }

    if (profile.role !== expectedRole) {
      router.replace(roleHome(profile.role));
      return;
    }

    setState("ready");
  }, [expectedRole, router]);

  useEffect(() => {
    let active = true;
    const runCheck = async () => {
      if (!active) return;
      await verifyAccess();
    };

    runCheck();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        router.replace("/login");
      } else if (event === "SIGNED_IN" || event === "USER_UPDATED") {
        // Let Supabase finish its auth event before making another client request.
        window.setTimeout(runCheck, 0);
      }
    });

    const onReturn = () => runCheck();
    window.addEventListener("popstate", onReturn);
    window.addEventListener("pageshow", onReturn);
    window.addEventListener("focus", onReturn);

    return () => {
      active = false;
      subscription.unsubscribe();
      window.removeEventListener("popstate", onReturn);
      window.removeEventListener("pageshow", onReturn);
      window.removeEventListener("focus", onReturn);
    };
  }, [router, verifyAccess]);

  if (state === "ready") return children;

  return (
    <main className="flex min-h-[50vh] items-center justify-center bg-slate-950 px-4 text-slate-100">
      {state === "checking" ? (
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" aria-label="Vérification du profil" />
      ) : (
        <div className="max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-5 text-center">
          <p className="font-semibold text-white">Impossible de vérifier ton profil.</p>
          <p className="mt-2 text-sm text-slate-400">Actualise la page ou reconnecte-toi pour retrouver le bon espace.</p>
          <button type="button" onClick={() => router.replace("/login")} className="mt-4 rounded-xl bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950">
            Aller à la connexion
          </button>
        </div>
      )}
    </main>
  );
}
