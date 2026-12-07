"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { normalizeMovementName } from "../lib/sessionProgress";

function getMovementSuggestions(movements, query) {
  const normalizedQuery = normalizeMovementName(query);
  const unique = new Map();

  (Array.isArray(movements) ? movements : []).forEach((item) => {
    const movement = String(item || "").trim();
    const normalized = normalizeMovementName(movement);
    if (movement && normalized && !unique.has(normalized)) unique.set(normalized, movement);
  });

  return [...unique.values()]
    .map((movement) => {
      const normalized = normalizeMovementName(movement);
      const position = normalizedQuery ? normalized.indexOf(normalizedQuery) : 0;
      if (normalizedQuery && position < 0) return null;
      const rank = !normalizedQuery ? 4
        : normalized === normalizedQuery ? 0
        : normalized.startsWith(normalizedQuery) ? 1
        : normalized.split(" ").some((word) => word.startsWith(normalizedQuery)) ? 2
        : 3;
      return { movement, rank, position };
    })
    .filter(Boolean)
    .sort((a, b) => a.rank - b.rank || a.position - b.position || a.movement.localeCompare(b.movement, "fr"))
    .map(({ movement }) => movement);
}

export default function MovementPicker({ value, onChange, movements, placeholder, className, required = false }) {
  const rootRef = useRef(null);
  const generatedId = useId().replace(/:/g, "");
  const listId = `movement-suggestions-${generatedId}`;
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const suggestions = useMemo(() => getMovementSuggestions(movements, showAll ? "" : value), [movements, showAll, value]);

  useEffect(() => {
    const closeOnOutsidePointer = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, []);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [value]);

  const selectMovement = (movement) => {
    onChange(movement);
    setShowAll(false);
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative w-full">
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        required={required}
        onChange={(event) => { onChange(event.target.value); setShowAll(false); setOpen(true); }}
        onFocus={() => { if (!value) setShowAll(true); setOpen(true); }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
            setHighlightedIndex((index) => Math.min(index + 1, Math.max(suggestions.length - 1, 0)));
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setHighlightedIndex((index) => Math.max(index - 1, 0));
          } else if (event.key === "Escape") {
            setOpen(false);
          } else if (event.key === "Enter" && open && suggestions.length) {
            event.preventDefault();
            selectMovement(suggestions[highlightedIndex] || suggestions[0]);
          }
        }}
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && suggestions.length ? `${listId}-${highlightedIndex}` : undefined}
        className={`${className || "w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"} pr-20 focus:outline-none focus:border-amber-400`}
      />
      {value && (
        <button
          type="button"
          aria-label="Effacer le mouvement"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            onChange("");
            setShowAll(true);
            setOpen(true);
            setHighlightedIndex(0);
          }}
          className="absolute right-9 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-white focus:outline-none focus:ring-2 focus:ring-amber-400/60"
        >
          <X className="h-4 w-4" />
        </button>
      )}
      <button
        type="button"
        aria-label={open ? "Fermer la liste des mouvements" : "Afficher la liste des mouvements"}
        aria-expanded={open}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          if (open) {
            setOpen(false);
          } else {
            setShowAll(true);
            setOpen(true);
          }
          setHighlightedIndex(0);
        }}
        className="absolute right-1 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-400/60"
      >
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div id={listId} role="listbox" aria-label="Mouvements du catalogue" className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 max-h-60 overflow-y-auto overscroll-contain rounded-xl border border-slate-700 bg-slate-950 p-1 shadow-2xl shadow-black/50">
          {suggestions.length ? suggestions.map((movement, index) => (
            <button
              key={movement}
              id={`${listId}-${index}`}
              type="button"
              role="option"
              aria-selected={normalizeMovementName(movement) === normalizeMovementName(value)}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setHighlightedIndex(index)}
              onClick={() => selectMovement(movement)}
              className={`block w-full rounded-lg px-3 py-2.5 text-left text-xs transition ${highlightedIndex === index ? "bg-amber-400/15 text-amber-200" : "text-slate-200 hover:bg-amber-400/10 hover:text-amber-300"}`}
            >
              {movement}
            </button>
          )) : <p className="px-3 py-3 text-xs text-slate-500">Aucun mouvement correspondant dans le catalogue.</p>}
        </div>
      )}
    </div>
  );
}
