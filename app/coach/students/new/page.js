"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Save, UserRound } from "lucide-react";
import { supabase } from "../../../../lib/supabase";
import { isValidInternationalPhone, normalizeInternationalPhone } from "../../../../lib/whatsapp";

export default function CreateOfflineStudentPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("+33");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (!fullName.trim()) { setError("Indiquez le nom de l’élève."); return; }
    if (!isValidInternationalPhone(phone)) { setError("Le numéro doit commencer par + et l’indicatif du pays, par exemple +33 6 12 34 56 78."); return; }
    setSaving(true);
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) { router.replace("/login"); return; }
      const { data, error: insertError } = await supabase.from("coach_clients").insert({
        coach_id: user.id,
        full_name: fullName.trim(),
        email: email.trim().toLowerCase() || null,
        phone: normalizeInternationalPhone(phone) || null,
      }).select("id").single();
      if (insertError) throw insertError;
      router.push(`/coach/students/${data.id}`);
    } catch (submitError) {
      setError(submitError.message || "L’élève n’a pas pu être créé.");
    } finally {
      setSaving(false);
    }
  };

  return <main className="min-h-screen bg-slate-950 px-4 py-6 text-slate-100 sm:px-6">
    <div className="mx-auto max-w-xl space-y-6">
      <Link href="/coach" className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-amber-300"><ArrowLeft className="h-4 w-4" />Retour aux élèves</Link>
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/20 bg-amber-400/10 text-amber-300"><UserRound className="h-5 w-5" /></div>
        <p className="mt-4 text-[10px] font-bold uppercase tracking-wider text-amber-300">Dossier coach</p>
        <h1 className="mt-1 text-2xl font-black text-white">Ajouter un élève sans compte</h1>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">Créez un dossier de suivi privé. L’élève n’aura pas accès à l’application tant que vous ne lui aurez pas envoyé un lien d’activation.</p>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block space-y-1.5"><span className="text-xs font-bold text-slate-300">Nom et prénom *</span><input value={fullName} onChange={(event) => setFullName(event.target.value)} required autoFocus className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-sm text-white outline-none focus:border-amber-400" placeholder="Ex. Camille Martin" /></label>
          <label className="block space-y-1.5"><span className="text-xs font-bold text-slate-300">Téléphone / WhatsApp <span className="font-normal text-slate-500">(facultatif)</span></span><input type="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-sm text-white outline-none focus:border-amber-400" placeholder="+33 6 12 34 56 78" pattern="[+][1-9][0-9 .()-]{7,22}" title="Indicatif du pays obligatoire, par exemple +33 6 12 34 56 78" /></label><p className="-mt-2 text-[10px] text-slate-500">Saisissez le numéro au format international, avec + et l’indicatif du pays.</p>
          <label className="block space-y-1.5"><span className="text-xs font-bold text-slate-300">Adresse e-mail <span className="font-normal text-slate-500">(facultatif)</span></span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-sm text-white outline-none focus:border-amber-400" placeholder="camille@example.com" /><span className="block text-[11px] text-slate-500">Vous pourrez l’utiliser plus tard pour lui envoyer un lien d’activation et rattacher son compte à son suivi.</span></label>
          {error && <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/5 p-3 text-xs text-rose-300">{error}</p>}
          <button type="submit" disabled={saving} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-sm font-black text-slate-950 hover:bg-amber-300 disabled:opacity-50">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Créer le dossier élève</button>
        </form>
      </section>
    </div>
  </main>;
}
