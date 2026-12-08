"use client";

import { useState } from "react";
import { ChevronDown, Link2, Plus, Trash2 } from "lucide-react";

export default function ExerciseVideoLinksEditor({ links = [], onChange }) {
  const [open, setOpen] = useState(false);
  const items = Array.isArray(links) ? links : [];
  const filledCount = items.filter((item) => typeof item?.url === "string" && item.url.trim()).length;

  const updateLink = (index, field, value) => {
    onChange(items.map((item, itemIndex) => itemIndex === index ? { ...item, [field]: value } : item));
  };
  const removeLink = (index) => onChange(items.filter((_, itemIndex) => itemIndex !== index));
  const addLink = () => {
    onChange([...items, { label: "", url: "" }]);
    setOpen(true);
  };

  return (
    <div className="rounded-xl border border-slate-700/70 bg-slate-950/45">
      <button type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[10px] font-bold text-slate-400 transition hover:text-amber-200">
        <span className="inline-flex items-center gap-2"><Link2 className="h-3.5 w-3.5 text-amber-300/80" />{filledCount ? `Vidéos · ${filledCount}` : "Ajouter un lien vidéo"}<span className="font-normal text-slate-600">facultatif</span></span>
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="space-y-2 border-t border-slate-800 px-3 py-3">
        {items.map((item, index) => <div key={index} className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)_2rem] items-center gap-2">
          <input type="text" value={item?.label || ""} onChange={(event) => updateLink(index, "label", event.target.value)}
            aria-label={`Nom de la vidéo ${index + 1}`} placeholder={`Vidéo ${index + 1}`}
            className="min-w-0 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-[10px] text-white placeholder:text-slate-600 focus:border-amber-400 focus:outline-none" />
          <input type="url" value={item?.url || ""} onChange={(event) => updateLink(index, "url", event.target.value)}
            aria-label={`Lien vidéo ${index + 1}`} placeholder="https://…"
            className="min-w-0 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-[10px] text-white placeholder:text-slate-600 focus:border-amber-400 focus:outline-none" />
          <button type="button" onClick={() => removeLink(index)} aria-label={`Supprimer le lien vidéo ${index + 1}`}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 text-slate-500 transition hover:border-rose-400/40 hover:text-rose-300">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>)}
        <button type="button" onClick={addLink} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-[10px] font-bold text-slate-400 transition hover:border-amber-400/40 hover:text-amber-200">
          <Plus className="h-3 w-3" />Ajouter un lien
        </button>
      </div>}
    </div>
  );
}
