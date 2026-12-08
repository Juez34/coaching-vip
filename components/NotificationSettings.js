"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, BellRing, Dumbbell, Loader2, Settings2 } from "lucide-react";
import { supabase } from "../lib/supabase";

const DEFAULTS = {
  sessions: { bell: true, push: true },
  requests: { bell: true, push: true },
};
const LABELS = {
  sessions: { title: "Séances", description: "Séance à réaliser ou séance terminée à relire." },
  requests: { title: "Demandes", description: "Nouvelle demande de mise en relation reçue." },
};

function base64UrlToBytes(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

export default function NotificationSettings({ role }) {
  const router = useRouter();
  const [userId, setUserId] = useState(null);
  const [preferences, setPreferences] = useState(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState("");
  const [message, setMessage] = useState("");
  const [pushStatus, setPushStatus] = useState("checking");
  const [pushBusy, setPushBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      const { data: authData } = await supabase.auth.getUser();
      const user = authData?.user;
      if (!user) { router.replace("/"); return; }
      const { data, error } = await supabase.from("profiles")
        .select("notifications_preferences").eq("id", user.id).maybeSingle();
      if (!active) return;
      setUserId(user.id);
      if (error) setMessage("Impossible de charger les préférences : " + error.message);
      const saved = data?.notifications_preferences;
      if (saved && typeof saved === "object") {
        setPreferences({
          sessions: { ...DEFAULTS.sessions, ...(saved.sessions || {}) },
          requests: { ...DEFAULTS.requests, ...(saved.requests || {}) },
        });
      }
      setLoading(false);
    }
    load();
    return () => { active = false; };
  }, [router]);

  useEffect(() => {
    let active = true;
    async function inspect() {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        if (active) setPushStatus("unavailable");
        return;
      }
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      if (active) setPushStatus(subscription ? "enabled" : Notification.permission === "denied" ? "blocked" : "disabled");
    }
    inspect().catch(() => active && setPushStatus("unavailable"));
    return () => { active = false; };
  }, []);

  const setPreference = async (category, channel, checked) => {
    if (!userId || savingKey) return;
    const next = { ...preferences, [category]: { ...preferences[category], [channel]: checked } };
    setPreferences(next);
    setSavingKey(category + channel);
    setMessage("");
    const { error } = await supabase.from("profiles").update({ notifications_preferences: next }).eq("id", userId);
    setSavingKey("");
    if (error) {
      setPreferences(preferences);
      setMessage("Impossible d’enregistrer ce réglage : " + error.message);
      return;
    }
    window.dispatchEvent(new CustomEvent("coaching-notification-preferences-updated"));
    setMessage("Préférences enregistrées.");
  };

  const togglePushDevice = async () => {
    if (pushBusy || pushStatus === "unavailable" || pushStatus === "blocked") return;
    setPushBusy(true);
    setMessage("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Reconnecte-toi pour modifier les notifications.");
      const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      const existing = await registration.pushManager.getSubscription();
      if (existing) {
        const response = await fetch("/api/push/subscriptions", { method: "DELETE", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify({ endpoint: existing.endpoint }) });
        if (!response.ok) throw new Error("Impossible de désactiver les notifications sur cet appareil.");
        await existing.unsubscribe();
        setPushStatus("disabled");
        setMessage("Notifications push désactivées sur cet appareil.");
      } else {
        if (!process.env.NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY) throw new Error("Les notifications push ne sont pas configurées sur le serveur.");
        const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
        if (permission !== "granted") {
          setPushStatus(permission === "denied" ? "blocked" : "disabled");
          setMessage("Autorise les notifications dans les réglages du navigateur.");
          return;
        }
        const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(process.env.NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY) });
        const response = await fetch("/api/push/subscriptions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify(subscription.toJSON()) });
        if (!response.ok) { await subscription.unsubscribe(); throw new Error("Impossible d’enregistrer cet appareil pour les notifications."); }
        setPushStatus("enabled");
        setMessage("Notifications push activées sur cet appareil.");
      }
    } catch (error) {
      setMessage(error?.message || "Les notifications n’ont pas pu être mises à jour.");
    } finally { setPushBusy(false); }
  };

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="h-7 w-7 animate-spin text-amber-400" /></div>;

  const Switch = ({ checked, onChange, label, disabled }) => (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
      onClick={() => onChange(!checked)} className={"relative inline-flex h-6 w-11 shrink-0 rounded-full transition " + (checked ? "bg-amber-400" : "bg-slate-700") + (disabled ? " opacity-50" : "")}>
      <span className={"mt-0.5 h-5 w-5 rounded-full bg-white shadow transition " + (checked ? "translate-x-5" : "translate-x-0.5")} />
    </button>
  );

  return <main className="min-h-screen bg-slate-950 px-4 py-6 text-slate-100 sm:px-6"><div className="mx-auto max-w-3xl space-y-6 pb-20">
    <header className="rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
      <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">Mon espace</p>
      <h1 className="mt-2 text-2xl font-black text-white">Notifications et réglages</h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-400">Choisissez les alertes affichées dans la cloche et celles envoyées en push sur cet appareil.</p>
    </header>

    <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
      <div className="flex items-center gap-3 border-b border-slate-800 p-5">
        <Bell className="h-5 w-5 text-amber-300" />
        <div><h2 className="text-sm font-bold text-white">Types de notification</h2><p className="mt-1 text-xs text-slate-400">Les demandes reçues et les séances sont réglables séparément.</p></div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_4.5rem_4.5rem] items-center gap-3 border-b border-slate-800 px-5 py-3 text-[10px] font-bold uppercase tracking-wide text-slate-500">
        <span>Événement</span><span className="text-center">Cloche</span><span className="text-center">Push</span>
      </div>
      {Object.entries(LABELS).map(([category, item]) => <div key={category} className="grid grid-cols-[minmax(0,1fr)_4.5rem_4.5rem] items-center gap-3 border-b border-slate-800/70 px-5 py-4 last:border-b-0">
        <div><p className="text-sm font-semibold text-white">{item.title}</p><p className="mt-1 text-xs leading-relaxed text-slate-400">{item.description}</p></div>
        {["bell", "push"].map((channel) => <div key={channel} className="flex justify-center">
          <Switch checked={Boolean(preferences[category]?.[channel])} label={item.title + " — " + (channel === "bell" ? "cloche" : "push")}
            disabled={Boolean(savingKey)} onChange={(checked) => setPreference(category, channel, checked)} />
        </div>)}
      </div>)}
      <div className="border-t border-slate-800 p-5">
        <button type="button" onClick={togglePushDevice} disabled={pushBusy || pushStatus === "checking" || pushStatus === "unavailable" || pushStatus === "blocked"}
          className="flex w-full items-center gap-3 rounded-xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-left transition hover:border-amber-400/50 disabled:cursor-not-allowed disabled:opacity-60">
          <BellRing className="h-5 w-5 shrink-0 text-amber-300" />
          <span className="flex-1"><span className="block text-sm font-semibold text-white">{pushBusy ? "Mise à jour…" : pushStatus === "enabled" ? "Push activé sur cet appareil" : pushStatus === "blocked" ? "Push bloqué par le navigateur" : pushStatus === "unavailable" ? "Push indisponible sur cet appareil" : "Activer les push sur cet appareil"}</span><span className="mt-0.5 block text-xs text-slate-400">L’autorisation de l’appareil est nécessaire en plus des choix par type ci-dessus.</span></span>
          {pushStatus === "enabled" && <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />}
        </button>
        {message && <p role="status" aria-live="polite" className="mt-3 text-xs text-slate-300">{message}</p>}
      </div>
    </section>

    {role === "coach" && <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <div className="flex items-start gap-3"><Settings2 className="mt-0.5 h-5 w-5 text-amber-300" /><div className="flex-1"><h2 className="text-sm font-bold text-white">Catalogue du coach</h2><p className="mt-1 text-xs leading-relaxed text-slate-400">Organisez vos mouvements et catégories utilisés dans les séances et le suivi.</p>
        <Link href="/coach/settings/movements" className="mt-4 inline-flex items-center gap-2 rounded-xl border border-amber-400/30 px-4 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-400/10"><Dumbbell className="h-4 w-4" />Gérer le catalogue</Link>
      </div></div>
    </section>}
  </div></main>;
}
