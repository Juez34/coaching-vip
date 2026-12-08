"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "../lib/supabase";
import { Menu, X, LayoutDashboard, UserRound, Users, Dumbbell, LogOut, ChevronDown, Search, Inbox, UserPlus, Bell, BellRing, Settings } from "lucide-react";

const ROLE_ITEMS = {
  admin: [
    { label: "Mon tableau de bord", href: "/admin", icon: LayoutDashboard },
    { label: "Mon profil", href: "/admin/profile", icon: UserRound },
  ],
  coach: [
    { label: "Mon tableau de bord", href: "/coach", icon: LayoutDashboard },
    { label: "Mes élèves", href: "/coach", icon: Users },
    { label: "Trouver un élève", href: "/coach/students/search", icon: UserPlus },
    { label: "Demandes reçues", href: "/coach/requests", icon: Inbox },
    { label: "Catalogue de mouvements", href: "/coach/settings/movements", icon: Dumbbell },
    { label: "Réglages", href: "/coach/settings", icon: Settings },
    { label: "Mon profil", href: "/coach/profile", icon: UserRound },
  ],
  student: [
    { label: "Mon tableau de bord", href: "/client", icon: LayoutDashboard },
    { label: "Mes séances", href: "/client", icon: Dumbbell },
    { label: "Trouver un coach", href: "/client/coaches", icon: Search },
    { label: "Mes demandes", href: "/client/requests", icon: Inbox },
    { label: "Réglages", href: "/client/settings", icon: Settings },
    { label: "Mon profil", href: "/client/profile", icon: UserRound },
  ],
};

function base64UrlToBytes(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

export default function RoleNavigation({ role = "student" }) {
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [notificationCount, setNotificationCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [pushStatus, setPushStatus] = useState("checking");
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMessage, setPushMessage] = useState("");
  const menuRef = useRef(null);
  const router = useRouter();
  const items = ROLE_ITEMS[role] || ROLE_ITEMS.student;

  useEffect(() => {
    let active = true;
    const loadNotifications = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const [profileResult, requestResult] = await Promise.all([
        supabase.from("profiles").select("notifications_preferences").eq("id", user.id).maybeSingle(),
        supabase.rpc("list_coaching_requests"),
      ]);
      if (!active) return;
      const preferences = profileResult.data?.notifications_preferences || {};
      const bellEnabled = (category) => preferences[category]?.bell !== false;
      const incomingRequests = (requestResult.data || []).filter((item) => item.receiver_id === user.id && item.status === "pending");
      setPendingCount(incomingRequests.length);
      const next = incomingRequests.filter(() => bellEnabled("requests")).map((item) => ({
        id: "request-" + item.id,
        title: "Demande de " + (item.sender_name || (role === "coach" ? "un élève" : "un coach")),
        detail: "Nouvelle demande de mise en relation",
        date: item.created_at,
        href: role === "coach" ? "/coach/requests" : "/client/requests",
        category: "requests",
      }));
      if (role === "student") {
        const [{ data: programs }, { data: logs }] = await Promise.all([
          supabase.from("programs").select("id,title,scheduled_at").or("student_id.eq." + user.id + ",user_id.eq." + user.id).order("scheduled_at", { ascending: true }).limit(50),
          supabase.from("workout_logs").select("program_id").eq("user_id", user.id).eq("status", "completed"),
        ]);
        const completed = new Set((logs || []).map((item) => String(item.program_id)));
        if (bellEnabled("sessions")) (programs || []).filter((item) => !completed.has(String(item.id))).forEach((item) => next.push({
          id: "session-" + item.id,
          title: item.title || "Séance à réaliser",
          detail: "Séance à réaliser",
          date: item.scheduled_at,
          href: "/client/workout/" + item.id,
          category: "sessions",
        }));
      } else if (role === "coach") {
        const { data: logs } = await supabase.from("workout_logs").select("id,program_id,user_id,completed_at").eq("coach_reviewed", false).order("completed_at", { ascending: false }).limit(50);
        const programIds = [...new Set((logs || []).map((item) => item.program_id).filter(Boolean))];
        const userIds = [...new Set((logs || []).map((item) => item.user_id).filter(Boolean))];
        const [{ data: programs }, { data: profiles }] = await Promise.all([
          programIds.length ? supabase.from("programs").select("id,title").in("id", programIds) : Promise.resolve({ data: [] }),
          userIds.length ? supabase.from("profiles").select("id,full_name").in("id", userIds) : Promise.resolve({ data: [] }),
        ]);
        const byProgram = new Map((programs || []).map((item) => [String(item.id), item]));
        const byProfile = new Map((profiles || []).map((item) => [String(item.id), item.full_name]));
        if (bellEnabled("sessions")) (logs || []).forEach((item) => next.push({
          id: "log-" + item.id,
          title: byProgram.get(String(item.program_id))?.title || "Séance réalisée",
          detail: (byProfile.get(String(item.user_id)) || "Élève") + " · à relire",
          date: item.completed_at,
          href: "/coach/history/program/" + item.program_id,
          category: "sessions",
        }));
      }
      if (!active) return;
      next.sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
      setNotifications(next);
      setNotificationCount(next.length);
    };
    loadNotifications();
    const onFocus = () => loadNotifications();
    const onPreferencesChanged = () => loadNotifications();
    const interval = window.setInterval(loadNotifications, 60000);
    window.addEventListener("focus", onFocus);
    window.addEventListener("coaching-notification-preferences-updated", onPreferencesChanged);
    return () => {
      active = false;
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("coaching-notification-preferences-updated", onPreferencesChanged);
      window.clearInterval(interval);
    };
  }, [role]);

  useEffect(() => {
    const onPointerDown = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) { setOpen(false); setNotificationsOpen(false); }
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") { setOpen(false); setNotificationsOpen(false); }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (typeof navigator.setAppBadge !== "function") return;
    const updateBadge = notificationCount > 0
      ? navigator.setAppBadge(notificationCount)
      : navigator.clearAppBadge?.();
    Promise.resolve(updateBadge).catch(() => {});
  }, [notificationCount]);

  useEffect(() => {
    let active = true;
    const inspectPushSubscription = async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        if (active) setPushStatus("unavailable");
        return;
      }
      try {
        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager.getSubscription();
        if (active) setPushStatus(subscription ? "enabled" : Notification.permission === "denied" ? "blocked" : "disabled");
      } catch {
        if (active) setPushStatus("unavailable");
      }
    };
    inspectPushSubscription();
    return () => { active = false; };
  }, []);

  const handlePushToggle = async () => {
    if (pushStatus === "unavailable" || pushStatus === "blocked" || pushBusy) return;
    setPushBusy(true);
    setPushMessage("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Reconnecte-toi pour modifier les notifications.");
      const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      const existing = await registration.pushManager.getSubscription();
      if (existing) {
        const response = await fetch("/api/push/subscriptions", { method: "DELETE", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify({ endpoint: existing.endpoint }) });
        if (!response.ok) throw new Error("Impossible de désactiver les notifications.");
        await existing.unsubscribe();
        setPushStatus("disabled");
        setPushMessage("Notifications désactivées sur cet appareil.");
      } else {
        if (!process.env.NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY) throw new Error("Les notifications push ne sont pas encore configurées.");
        const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
        if (permission !== "granted") {
          setPushStatus(permission === "denied" ? "blocked" : "disabled");
          setPushMessage("Autorise les notifications dans les réglages du navigateur.");
          return;
        }
        const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(process.env.NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY) });
        const response = await fetch("/api/push/subscriptions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify(subscription.toJSON()) });
        if (!response.ok) {
          await subscription.unsubscribe();
          throw new Error("Impossible d’enregistrer cet appareil pour les notifications.");
        }
        setPushStatus("enabled");
        setPushMessage("Notifications activées sur cet appareil.");
      }
    } catch (error) {
      setPushMessage(error?.message || "Les notifications n’ont pas pu être activées.");
    } finally {
      setPushBusy(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("Erreur lors de la déconnexion :", error);
      setSigningOut(false);
      return;
    }
    setOpen(false);
    router.replace("/");
    router.refresh();
  };

  return (
    <header className="vip-nav sticky top-0 z-50 isolate border-b border-slate-800 bg-slate-950/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href={role === "admin" ? "/admin" : role === "coach" ? "/coach" : "/client"} className="flex min-w-0 items-center gap-2.5">
          <img src="/logo.webp" alt="" aria-hidden="true" className="h-9 w-12 shrink-0 object-contain sm:h-10 sm:w-14" />
          <span className="min-w-0"><span className="block truncate text-sm font-black tracking-wide text-white">COACHING <span className="text-amber-400">VIP</span></span>
          <span className="block text-[10px] uppercase tracking-wider text-slate-500">{role === "admin" ? "Espace administrateur" : role === "coach" ? "Espace coach" : "Espace élève"}</span></span>
        </Link>

        <div className="relative flex items-center gap-2" ref={menuRef}>
          {role !== "admin" && <button type="button" onClick={() => { setNotificationsOpen((value) => !value); setOpen(false); }} aria-expanded={notificationsOpen} aria-label={"Notifications (" + notificationCount + ")"} title=Séances et demandes reçues className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-400/60 hover:text-amber-300">
            <Bell className="h-4 w-4" />
            {notificationCount > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-amber-400 px-1.5 py-0.5 text-center text-[10px] font-black text-slate-950">{notificationCount > 99 ? "99+" : notificationCount}</span>}
          </button>}
          {notificationsOpen && <section className="absolute right-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl shadow-black/50" aria-label="Liste des notifications">
            <div className="border-b border-slate-800 px-4 py-3"><p className="text-sm font-bold text-white">Notifications</p><p className="text-xs text-slate-400">{role === "coach" ? "Séances réalisées à relire" : "Séances à faire"}</p></div>
            {role !== "admin" && <div className="border-b border-slate-800 px-3 py-3">
              <button type="button" onClick={handlePushToggle} disabled={pushBusy || pushStatus === "checking" || pushStatus === "unavailable" || pushStatus === "blocked"} aria-pressed={pushStatus === "enabled"} className="flex w-full items-center gap-2 rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2.5 text-left text-xs font-semibold text-slate-100 transition hover:border-amber-400/50 disabled:cursor-not-allowed disabled:opacity-60">
                <BellRing className="h-4 w-4 shrink-0 text-amber-300" />
                <span className="flex-1">{pushBusy ? "Mise à jour…" : pushStatus === "enabled" ? "Désactiver les notifications push" : pushStatus === "blocked" ? "Notifications bloquées par le navigateur" : pushStatus === "unavailable" ? "Notifications indisponibles sur cet appareil" : "Activer les notifications push"}</span>
                {pushStatus === "enabled" && <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-400" />}
              </button>
              {pushMessage && <p role="status" className="px-1 pt-2 text-[11px] text-slate-400">{pushMessage}</p>}
            </div>}
            <div className="max-h-[70vh] overflow-y-auto p-2">
              {notifications.length ? notifications.map((item) => <Link key={item.id} href={item.href} onClick={() => setNotificationsOpen(false)} className="block rounded-xl px-3 py-3 hover:bg-slate-800">
                <span className="block truncate text-sm font-semibold text-white">{item.title}</span>
                {item.detail && <span className="mt-0.5 block text-xs text-amber-300">{item.detail}</span>}
                {item.date && <span className="mt-0.5 block text-xs text-slate-400">{new Date(item.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</span>}
              </Link>) : <p className="px-3 py-5 text-center text-sm text-slate-400">Aucune notification.</p>}
            </div>
          </section>}
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-haspopup="menu"
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-semibold text-slate-100 transition hover:border-amber-400/60 hover:text-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-400/60"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            <span>Menu</span>
            <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>

          {open && (
            <nav role="menu" aria-label="Navigation principale" className="absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 p-2 shadow-2xl shadow-black/40">
              {items.map(({ label, href, icon: Icon }, index) => (
                <Link
                  key={label}
                  href={href}
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-200 transition hover:bg-slate-800 hover:text-amber-300 ${index ? "mt-1" : ""}`}
                >
                  <Icon className="h-4 w-4 shrink-0 text-amber-400" />
                  <span className="flex-1">{label}</span>
                  {pendingCount > 0 && (href === "/coach/requests" || href === "/client/requests") && <span className="min-w-5 rounded-full bg-amber-400 px-1.5 py-0.5 text-center text-[10px] font-black text-slate-950">{pendingCount > 99 ? "99+" : pendingCount}</span>}
                </Link>
              ))}
              <div className="my-2 border-t border-slate-800" />
              <button
                type="button"
                role="menuitem"
                onClick={handleSignOut}
                disabled={signingOut}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-rose-300 transition hover:bg-rose-500/10 disabled:opacity-60"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>{signingOut ? "Déconnexion…" : "Déconnexion"}</span>
              </button>
            </nav>
          )}
        </div>
      </div>
    </header>
  );
}
