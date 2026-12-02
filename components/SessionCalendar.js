"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, Copy, Download, Dumbbell, Pencil, Trash2 } from "lucide-react";
import { getMonthGrid, localDateKey } from "../lib/sessionCalendar";
import { getExerciseFormat, parseTabataDetails } from "../lib/exerciseFormat";

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const CALENDAR_MODES = [
  { id: "month", label: "Mois" },
  { id: "week", label: "Semaine" },
  { id: "day", label: "Jour" },
];

export function SessionViewToggle({ view, onChange }) {
  return (
    <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1" role="group" aria-label="Mode d’affichage des séances">
      {[{ id: "list", label: "Liste" }, { id: "calendar", label: "Calendrier" }].map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={view === option.id}
          onClick={() => onChange(option.id)}
          className={`rounded-lg px-3 py-2 text-xs font-bold transition-colors ${view === option.id ? "bg-amber-400 text-slate-950" : "text-slate-400 hover:text-white"}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function startOfWeek(date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

function dateTitle(date, options) {
  return date.toLocaleDateString("fr-FR", options);
}

function eventReviewStatus(event) {
  if (event.kind !== "completed") {
    return { label: "Prévue", shortLabel: null, color: "amber" };
  }
  const reviewed = event.coachReviewed ?? event.log?.coach_reviewed;
  return reviewed
    ? { label: "Lue par le coach", shortLabel: "Lue", color: "emerald" }
    : { label: "À lire par le coach", shortLabel: "À lire", color: "rose" };
}

function ResultSummary({ log, exercises, reviewColor }) {
  const completed = log.completed_sets || {};
  let rawPerformances = log.actual_performances || [];
  if (typeof rawPerformances === "string") {
    try { rawPerformances = JSON.parse(rawPerformances); } catch { rawPerformances = []; }
  }
  const performanceList = Array.isArray(rawPerformances) ? rawPerformances : null;
  const totalSets = (exercises || []).reduce((sum, exercise) => sum + Number(exercise.sets || 1), 0);
  const duration = Number(log.duration_seconds || 0);
  const bestSets = [];
  for (const exercise of exercises || []) {
    const savedExercise = performanceList?.find((item) => String(item.exercise_id) === String(exercise.id) || item.name === exercise.name);
    for (let index = 0; index < Number(exercise.sets || 1); index += 1) {
      const savedSet = savedExercise?.sets?.[index] || {};
      const isCompleted = completed[`${exercise.id}-${index}`] === true || savedSet.completed === true;
      if (!isCompleted) continue;
      const legacyPerformance = !performanceList ? rawPerformances[`${exercise.id}-${index}`] || {} : {};
      bestSets.push({
        key: `${exercise.id}-${index}`,
        label: exercise.name || "Série",
        value: [savedSet.reps || legacyPerformance.reps ? `${savedSet.reps || legacyPerformance.reps} reps` : null, savedSet.weight || legacyPerformance.weight ? `${savedSet.weight || legacyPerformance.weight} kg` : null].filter(Boolean).join(" · "),
        set: index + 1,
      });
    }
  }
  const completedCount = bestSets.length || Object.values(completed).filter(Boolean).length;

  return (
    <div className={`mt-3 rounded-lg border p-2.5 ${reviewColor === "rose" ? "border-rose-400/20 bg-rose-400/5" : "border-emerald-400/15 bg-emerald-400/5"}`} aria-label="Résultats de la séance">
      <p className={`text-[10px] font-bold uppercase tracking-wide ${reviewColor === "rose" ? "text-rose-300" : "text-emerald-300"}`}>
        Résultats · {completedCount}/{totalSets || completedCount} séries
        {duration >= 60 ? ` · ${Math.floor(duration / 60)} min` : duration > 0 ? ` · ${duration} s` : ""}
      </p>
      {bestSets.length > 0 && (
        <ul className="mt-1.5 space-y-1 text-[11px] text-slate-300">
          {bestSets.map((set) => <li key={set.key} className="truncate"><span className="text-white">{set.label}</span> · Série {set.set}{set.value && ` · ${set.value}`}</li>)}
        </ul>
      )}
      {log.student_comment && <p className="mt-1.5 line-clamp-2 text-[11px] italic text-slate-400">« {log.student_comment} »</p>}
    </div>
  );
}

function SessionCard({ event, isCoach, onDuplicate, onDelete }) {
  const completed = event.kind === "completed";
  const reviewStatus = eventReviewStatus(event);
  const exercises = event.exercises || [];
  const exerciseGroups = [];
  exercises.forEach((exercise) => { const last = exerciseGroups[exerciseGroups.length - 1]; if (last && exercise.order_index != null && last.order_index === exercise.order_index) last.items.push(exercise); else exerciseGroups.push({ order_index: exercise.order_index, items: [exercise] }); });
  return (
    <div className={`vip-session-card min-w-0 rounded-xl border p-3 transition-colors ${reviewStatus.color === "rose" ? "border-rose-400/25 bg-slate-900 hover:border-rose-300/60" : reviewStatus.color === "emerald" ? "border-emerald-400/20 bg-slate-900 hover:border-emerald-300/60" : "border-amber-400/20 bg-slate-900 hover:border-amber-400/50"}`}>
      <Link href={event.href} className="block">
      <div className="flex min-w-0 items-start gap-2">
        <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${reviewStatus.color === "rose" ? "bg-rose-400" : reviewStatus.color === "emerald" ? "bg-emerald-400" : "bg-amber-400"}`} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-bold text-white sm:text-sm">{event.title}</p>
          <p className={`mt-0.5 text-[10px] font-bold uppercase ${reviewStatus.color === "rose" ? "text-rose-300" : reviewStatus.color === "emerald" ? "text-emerald-400" : "text-amber-300"}`}>{completed ? `Réalisée · ${reviewStatus.label}` : reviewStatus.label}{completed && event.date && ` · ${new Date(event.date).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`}</p>
        </div>
      </div>

      {exercises.length > 0 && (
        <div className="mt-3 space-y-2">
          {exerciseGroups.map((group, groupIndex) => <div key={group.order_index ?? groupIndex} className={group.items.length > 1 ? "rounded-xl border border-violet-400/40 bg-violet-500/5 p-2" : ""}>
            {group.items.length > 1 && <p className="mb-1.5 text-[9px] font-black uppercase tracking-widest text-violet-300">Superset · {group.items[0].sets} séries communes</p>}
            <div className={group.items.length > 1 ? "grid grid-cols-2 gap-1.5" : "grid grid-cols-1 gap-1.5"}>
              {group.items.map((exercise) => { const format = getExerciseFormat(exercise.name); const color = format === "warmup" ? "border-cyan-400/30 bg-cyan-500/10 text-cyan-100" : format === "wod" ? "border-orange-400/30 bg-orange-500/10 text-orange-100" : format === "tabata" ? "border-fuchsia-400/30 bg-fuchsia-500/10 text-fuchsia-100" : group.items.length > 1 ? "border-violet-300/20 bg-slate-950/60 text-white" : "border-blue-400/30 bg-blue-500/10 text-blue-100"; return <div key={exercise.id || exercise.name} className={"rounded-lg border px-2 py-1.5 text-[10px] " + color}><span className="font-bold">{format === "warmup" && !String(exercise.name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes("echauffement") ? "Échauffement · " : format === "wod" && !String(exercise.name || "").toLowerCase().includes("wod") ? "WOD · " : format === "tabata" && !String(exercise.name || "").toLowerCase().includes("tabata") ? "Tabata · " : ""}{exercise.name}</span>{format === "standard" && exercise.sets && <span className="ml-1 opacity-70">{exercise.sets}×{exercise.reps || "…"}</span>}{format === "tabata" && <span className="ml-1 opacity-80">{parseTabataDetails(exercise.reps).work}s/{parseTabataDetails(exercise.reps).rest}s · {exercise.sets} tours</span>}</div>; })}
            </div>
          </div>)}
        </div>
      )}

      {isCoach && completed && event.log && <ResultSummary log={event.log} exercises={exercises} reviewColor={reviewStatus.color} />}
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {event.editHref && <Link href={event.editHref} title="Modifier la séance" aria-label="Modifier la séance" className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-sky-400/30 text-sky-300 hover:bg-sky-400/10"><Pencil className="h-3.5 w-3.5" /></Link>}
        {event.canDelete && event.programId && onDelete && <button type="button" onClick={(clickEvent) => onDelete(clickEvent, event)} title="Supprimer la séance" aria-label="Supprimer la séance" className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-400/30 text-rose-300 hover:bg-rose-400/10"><Trash2 className="h-3.5 w-3.5" /></button>}
        {isCoach && event.programId && <Link href={"/coach/programs/" + event.programId + "/export" + (event.log?.id ? "?log=" + event.log.id : "")} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-[10px] font-bold text-slate-300 hover:border-amber-400/50 hover:text-amber-300"><Download className="h-3 w-3" />Exporter en PDF</Link>}
        {!isCoach && event.programId && <Link href={"/client/history/" + event.programId + "/export" + (event.log?.id ? "?log=" + event.log.id : "")} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-[10px] font-bold text-slate-300 hover:border-amber-400/50 hover:text-amber-300"><Download className="h-3 w-3" />Imprimer / enregistrer en PDF</Link>}
        {isCoach && event.programId && onDuplicate && <button type="button" onClick={() => onDuplicate(event)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-[10px] font-bold text-slate-300 hover:border-amber-400/50 hover:text-amber-300"><Copy className="h-3 w-3" />Dupliquer</button>}
      </div>
    </div>
  );
}

export default function SessionCalendar({ events, isCoach = false, onSelectedDateChange, onDuplicate, onDelete, toolbar }) {
  const today = new Date();
  const [selectedDate, setSelectedDate] = useState(() => localDateKey(today));
  const [mode, setMode] = useState("month");
  const selected = new Date(`${selectedDate}T12:00:00`);
  const month = new Date(selected.getFullYear(), selected.getMonth(), 1, 12);
  const monthDays = useMemo(() => getMonthGrid(month.getFullYear(), month.getMonth()), [month.getFullYear(), month.getMonth()]);
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const date = startOfWeek(selected);
    date.setDate(date.getDate() + index);
    return date;
  }), [selectedDate]);
  const eventsByDay = useMemo(() => {
    const grouped = new Map();
    for (const event of events) {
      const key = localDateKey(event.date);
      if (!key) continue;
      grouped.set(key, [...(grouped.get(key) || []), event]);
    }
    for (const dayEvents of grouped.values()) dayEvents.sort((a, b) => new Date(a.date) - new Date(b.date));
    return grouped;
  }, [events]);
  const selectedEvents = eventsByDay.get(selectedDate) || [];
  const selectDate = (key) => {
    setSelectedDate(key);
    onSelectedDateChange?.(key);
  };
  useEffect(() => {
    onSelectedDateChange?.(selectedDate);
  }, [selectedDate, onSelectedDateChange]);

  const movePeriod = (amount) => {
    const next = new Date(selected);
    if (mode === "month") next.setMonth(next.getMonth() + amount);
    if (mode === "week") next.setDate(next.getDate() + amount * 7);
    if (mode === "day") next.setDate(next.getDate() + amount);
    selectDate(localDateKey(next));
  };
  const goToday = () => selectDate(localDateKey(new Date()));
  const heading = mode === "month"
    ? dateTitle(selected, { month: "long", year: "numeric" })
    : mode === "week"
      ? `${dateTitle(weekDays[0], { day: "numeric", month: "short" })} – ${dateTitle(weekDays[6], { day: "numeric", month: "short", year: "numeric" })}`
      : dateTitle(selected, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const renderMonth = () => (
    <div className="grid grid-cols-7 gap-1" role="grid" aria-label={heading}>
      {WEEKDAYS.map((day) => <div key={day} role="columnheader" className="py-2 text-center text-[10px] font-bold uppercase text-slate-500">{day}</div>)}
      {monthDays.map((day) => {
        const key = localDateKey(day);
        const dayEvents = eventsByDay.get(key) || [];
        const inMonth = day.getMonth() === month.getMonth();
        return (
          <div key={key} role="gridcell" className="min-w-0">
            <button
              type="button"
              aria-label={`${dateTitle(day, { dateStyle: "full" })}, ${dayEvents.length} événement${dayEvents.length > 1 ? "s" : ""}`}
              aria-pressed={selectedDate === key}
              onClick={() => selectDate(key)}
              className={`flex min-h-[5.25rem] w-full flex-col items-stretch gap-1 vip-calendar-day rounded-lg border p-1 text-left text-xs transition-colors sm:min-h-28 sm:p-1.5 ${selectedDate === key ? "border-amber-400 bg-amber-400/10" : "border-transparent hover:border-slate-700"} ${inMonth ? "text-slate-200" : "text-slate-600"}`}
            >
              <span className={`self-center font-semibold ${selectedDate === key ? "text-amber-300" : ""}`}>{day.getDate()}</span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                {dayEvents.slice(0, 2).map((event) => {
                  const status = eventReviewStatus(event);
                  const colorClass = status.color === "rose" ? "bg-rose-400/15 text-rose-300" : status.color === "emerald" ? "bg-emerald-400/15 text-emerald-300" : "bg-amber-400/15 text-amber-200";
                  return <span key={event.id} title={`${event.title} · ${status.label}`} className={`flex w-full min-w-0 items-center justify-between gap-1 rounded px-1 py-0.5 text-[8px] font-semibold leading-tight sm:text-[10px] ${colorClass}`}><span className="min-w-0 truncate">{event.title}</span>{status.shortLabel && <span className="shrink-0">{status.shortLabel}</span>}</span>;
                })}
                {dayEvents.length > 2 && <span className="text-center text-[8px] text-slate-400 sm:text-[10px]">+{dayEvents.length - 2}</span>}
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );

  const renderDay = (day, compact = false) => {
    const key = localDateKey(day);
    const dayEvents = eventsByDay.get(key) || [];
    return (
      <section key={key} className="min-w-0 space-y-2" aria-label={dateTitle(day, { dateStyle: "full" })}>
        <h4 className="border-b border-slate-800 pb-2">
          <button type="button" onClick={() => selectDate(key)} aria-pressed={selectedDate === key} className={`text-left text-[10px] font-bold uppercase tracking-wide sm:text-xs ${selectedDate === key ? "text-amber-300" : "text-slate-300"}`}>
            {dateTitle(day, { weekday: "long", day: "numeric", month: "long" })}
          </button>
        </h4>
        {dayEvents.length ? <div className={`grid gap-2 ${compact ? "" : "sm:grid-cols-2"}`}>{dayEvents.map((event) => <SessionCard key={event.id} event={event} isCoach={isCoach} onDuplicate={onDuplicate} onDelete={onDelete} />)}</div> : <p className="rounded-xl border border-dashed border-slate-800 p-4 text-xs text-slate-500">Aucune séance prévue ou réalisée.</p>}
      </section>
    );
  };

  return (
    <section className="space-y-4" aria-label="Calendrier des séances">
      <div className="vip-calendar-shell rounded-2xl border border-slate-800 bg-slate-900 p-3 sm:p-5">
        {toolbar && <div className="mb-4 border-b border-slate-700/60 pb-4">{toolbar}</div>}
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between gap-2 sm:justify-start">
            <button type="button" onClick={() => movePeriod(-1)} className="rounded-lg border border-slate-800 p-2 text-slate-300 hover:text-amber-400" aria-label="Période précédente"><ChevronLeft className="h-4 w-4" /></button>
            <h3 className="min-w-0 text-center text-sm font-bold capitalize text-white">{heading}</h3>
            <button type="button" onClick={() => movePeriod(1)} className="rounded-lg border border-slate-800 p-2 text-slate-300 hover:text-amber-400" aria-label="Période suivante"><ChevronRight className="h-4 w-4" /></button>
          </div>
          <div className="flex items-center justify-between gap-2 sm:justify-end">
            <button type="button" onClick={goToday} className="rounded-lg border border-slate-800 px-3 py-2 text-[11px] font-bold text-slate-300 hover:border-amber-400/50 hover:text-amber-300">Aujourd’hui</button>
            <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1" role="group" aria-label="Vue du calendrier">
              {CALENDAR_MODES.map((option) => <button key={option.id} type="button" aria-pressed={mode === option.id} onClick={() => setMode(option.id)} className={`rounded-lg px-2.5 py-2 text-[11px] font-bold transition-colors sm:px-3 ${mode === option.id ? "bg-amber-400 text-slate-950" : "text-slate-400 hover:text-white"}`}>{option.label}</button>)}
            </div>
          </div>
        </div>

        {mode === "month" && renderMonth()}
        {mode === "week" && (
          <div className="overflow-x-auto pb-2" aria-label="Semaine, une colonne par jour">
            <div className="grid min-w-[840px] grid-cols-7 gap-2">
              {weekDays.map((day) => renderDay(day, true))}
            </div>
          </div>
        )}
        {mode === "day" && renderDay(selected)}

        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-[10px] text-slate-400" aria-label="Légende du calendrier">
          <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-amber-400" />Séance prévue</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-rose-400" />Réalisée · à lire</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-emerald-400" />Réalisée · lue</span>
        </div>
      </div>

      {mode === "month" && (
        <div className="space-y-2" aria-live="polite">
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-400"><CalendarDays className="h-4 w-4 text-amber-400" />{dateTitle(selected, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</h3>
          {selectedEvents.length === 0 ? <p className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-xs text-slate-500">Aucun événement enregistré ce jour-là.</p> : selectedEvents.map((event) => <SessionCard key={event.id} event={event} isCoach={isCoach} onDuplicate={onDuplicate} onDelete={onDelete} />)}
        </div>
      )}
    </section>
  );
}
