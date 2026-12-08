"use client";
import React, { useState, useEffect, useLayoutEffect, useRef, Suspense } from "react";
import { supabase } from "../../../lib/supabase";
import MovementPicker from "../../../components/MovementPicker";
import ExerciseVideoLinksEditor from "../../../components/ExerciseVideoLinksEditor";
import { normalizeExerciseVideoLinks } from "../../../lib/exerciseVideoLinks";
import { 
  ArrowLeft, ArrowUp, ArrowDown, Loader2, Plus, Trash2, Dumbbell, Save, MessageSquare, History, CalendarDays, ClipboardList, ChevronDown, ChevronUp 
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { localDateInputValue } from "../../../lib/sessionCalendar";
import { findPersonalRecord, getPersonalRecord, hasPersonalRecord, PERSONAL_RECORD_EXERCISES } from "../../../lib/personalRecords";
import DatePickerField from "../../../components/DatePickerField";
import { getExerciseFormat, isOpenFormatExercise, parseTabataDetails, serializeTabataDetails } from "../../../lib/exerciseFormat";
import { collectSessionProgressRows, groupProgressByMovement, normalizeMovementName } from "../../../lib/sessionProgress";
import { sendPushNotificationSignal } from "../../../lib/pushNotifications";

function NewProgramForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialStudentId = searchParams.get("student");
  const initialClientId = searchParams.get("client");
  const sourceProgramId = searchParams.get("source");
  const initialScheduledDate = localDateInputValue(searchParams.get("date"));

  const [loading, setLoading] = useState(false);
  const loadingRef = useRef(false);
  loadingRef.current = loading;
  const hasUnsavedChangesRef = useRef(false);
  const guardHistoryEntryRef = useRef(false);
  const formUrlRef = useRef(null);
  const [showStudentProgress, setShowStudentProgress] = useState(false);
  const [mobilePanel, setMobilePanel] = useState("creation");
  const [showPreviousSessions, setShowPreviousSessions] = useState(false);
  const [previousSessions, setPreviousSessions] = useState([]);
  const [expandedPreviousSessionId, setExpandedPreviousSessionId] = useState(null);
  const [loadingPreviousSessions, setLoadingPreviousSessions] = useState(false);
  const [progressMovementSearch, setProgressMovementSearch] = useState("");
  const [trackedMovements, setTrackedMovements] = useState([]);
  const [movementCategoryMap, setMovementCategoryMap] = useState({});
  const draftKeyRef = useRef(null);
  const draftReadyRef = useRef(false);
  const markUnsavedChanges = () => {
    hasUnsavedChangesRef.current = true;
  };
  const [fetchingStudents, setFetchingStudents] = useState(true);
  const [students, setStudents] = useState([]);

  const [title, setTitle] = useState("");
  const [scheduledDate, setScheduledDate] = useState(initialScheduledDate);
  const [selectedStudentId, setSelectedStudentId] = useState(initialStudentId || "");
  const [selectedClientId, setSelectedClientId] = useState(initialClientId || "");
  const studentDashboardPathRef = useRef("/coach");
  const currentStudentOrClientId = selectedClientId || selectedStudentId || initialClientId || initialStudentId;
  studentDashboardPathRef.current = currentStudentOrClientId
    ? `/coach/students/${encodeURIComponent(currentStudentOrClientId)}`
    : "/coach";
  const [selectedStudentRecords, setSelectedStudentRecords] = useState({});
  const [movementHistory, setMovementHistory] = useState({});
  const [openMovementHistory, setOpenMovementHistory] = useState(null);
  const [exercises, setExercises] = useState([
    { name: "", sets: "3", reps: "10", target_weight: "", coach_comment: "", video_links: [], superset_group: null }
  ]);

  useLayoutEffect(() => {
    formUrlRef.current = window.location.href;
    const navigation = window.navigation;
    const supportsNavigateEvent = Boolean(navigation?.addEventListener);
    if (!supportsNavigateEvent && !guardHistoryEntryRef.current) {
      // Fallback for browsers without the Navigation API.
      window.history.pushState(
        { ...(window.history.state || {}), __coachingVipUnsavedGuard: true },
        "",
        formUrlRef.current
      );
      guardHistoryEntryRef.current = true;
    }
    const warning = "Des modifications ne sont pas enregistrées. Quitter cette page et les perdre ?";
    const warnBeforeUnload = (event) => {
      if (!hasUnsavedChangesRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    const warnBeforeBack = (event) => {
      if (supportsNavigateEvent) {
        if (event.navigationType !== "traverse" || !event.canIntercept) return;
        if (!hasUnsavedChangesRef.current && !loadingRef.current) return;
        // Intercept the traversal before Chromium starts a document unload.
        event.preventDefault();
      } else {
        if (!guardHistoryEntryRef.current) return;
        event.stopImmediatePropagation();
        // Keep the form entry at the top of history before asking.
        window.history.pushState(
          { ...(window.history.state || {}), __coachingVipUnsavedGuard: true },
          "",
          formUrlRef.current
        );
        guardHistoryEntryRef.current = true;
      }

      if (loadingRef.current) return;
      if (hasUnsavedChangesRef.current && !window.confirm(warning)) return;

      hasUnsavedChangesRef.current = false;
      if (draftKeyRef.current) window.sessionStorage.removeItem(draftKeyRef.current);
      router.replace(studentDashboardPathRef.current);
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    if (supportsNavigateEvent) {
      navigation.addEventListener("navigate", warnBeforeBack);
    } else {
      window.addEventListener("popstate", warnBeforeBack, true);
    }
    return () => {
      window.removeEventListener("beforeunload", warnBeforeUnload);
      if (supportsNavigateEvent) {
        navigation.removeEventListener("navigate", warnBeforeBack);
      } else {
        window.removeEventListener("popstate", warnBeforeBack, true);
      }
    };
  }, [router]);

  useEffect(() => {
    if (sourceProgramId) return;
    const key = `coaching-vip:new-program-draft:${window.location.pathname}${window.location.search}`;
    draftKeyRef.current = key;
    try {
      const saved = window.sessionStorage.getItem(key);
      if (saved) {
        const draft = JSON.parse(saved);
        if (typeof draft.title === "string") setTitle(draft.title);
        if (typeof draft.scheduledDate === "string") setScheduledDate(draft.scheduledDate);
        if (typeof draft.selectedStudentId === "string") setSelectedStudentId(draft.selectedStudentId);
        if (typeof draft.selectedClientId === "string") setSelectedClientId(draft.selectedClientId);
        if (Array.isArray(draft.exercises) && draft.exercises.length) setExercises(draft.exercises);
        hasUnsavedChangesRef.current = true;
      }
    } catch (error) {
      console.warn("Impossible de restaurer le brouillon de séance :", error);
    }
    draftReadyRef.current = true;
  }, [sourceProgramId]);

  useEffect(() => {
    if (!draftReadyRef.current || !draftKeyRef.current) return;
    try {
      window.sessionStorage.setItem(draftKeyRef.current, JSON.stringify({ title, scheduledDate, selectedStudentId, selectedClientId, exercises }));
    } catch (error) {
      console.warn("Impossible d’enregistrer le brouillon de séance :", error);
    }
  }, [title, scheduledDate, selectedStudentId, selectedClientId, exercises]);

  useEffect(() => {
    if (!sourceProgramId) return;
    const loadSourceProgram = async () => {
      const { data, error } = await supabase.from("programs").select("*, exercises(*)").eq("id", sourceProgramId).single();
      if (error) {
        console.error("Erreur de chargement de la séance à dupliquer :", error);
        return;
      }
      setTitle(data.title || "");
      if (!initialStudentId && !initialClientId) setSelectedStudentId(data.student_id || "");
      if (!initialClientId) setSelectedClientId(data.coach_client_id || "");
      const sourceExercises = (data.exercises || []).sort((a, b) => (a.order_index ?? a.id) - (b.order_index ?? b.id));
      const counts = sourceExercises.reduce((acc, exercise) => ({ ...acc, [exercise.order_index]: (acc[exercise.order_index] || 0) + 1 }), {});
      setExercises(sourceExercises.length ? sourceExercises.map(({ name, sets, reps, target_weight, coach_comment, video_links, order_index }) => ({ name: name || "", sets: String(sets || "3"), reps: String(reps || "10"), target_weight: target_weight || "", coach_comment: coach_comment || "", video_links: Array.isArray(video_links) ? video_links : [], superset_group: counts[order_index] > 1 ? `group-${order_index}` : null })) : [{ name: "", sets: "3", reps: "10", target_weight: "", coach_comment: "", video_links: [], superset_group: null }]);
    };
    loadSourceProgram();
  }, [sourceProgramId, initialStudentId]);

  async function fetchCoachStudents() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/");
        return;
      }

      const { data: coachSettings } = await supabase.from("profiles").select("tracked_movements, tracked_movement_category_map").eq("id", user.id).maybeSingle();
      setTrackedMovements(coachSettings?.tracked_movements || []);
      const savedCategoryMap = coachSettings?.tracked_movement_category_map;
      setMovementCategoryMap(savedCategoryMap && typeof savedCategoryMap === "object" && !Array.isArray(savedCategoryMap) ? savedCategoryMap : {});

      const { data: assignments, error: assignErr } = await supabase
        .from("student_coaches")
        .select("student_id")
        .eq("coach_id", user.id);

      if (assignErr) throw assignErr;

      const studentIds = (assignments || []).map((a) => a.student_id);

      const [{ data: studentProfiles, error: profilesError }, { data: offlineStudents, error: offlineError }] = await Promise.all([
        studentIds.length ? supabase.from("profiles").select("id, full_name, email, personal_records").in("id", studentIds).order("full_name", { ascending: true }) : Promise.resolve({ data: [], error: null }),
        supabase.from("coach_clients").select("id, full_name, email, linked_user_id").eq("coach_id", user.id).order("full_name", { ascending: true }),
      ]);
      if (profilesError) throw profilesError;
      if (offlineError) throw offlineError;
      const choices = [...(studentProfiles || []).map((item) => ({ ...item, choiceType: "account" })), ...(offlineStudents || []).map((item) => ({ ...item, choiceType: "offline" }))];
      setStudents(choices);
      if (initialClientId) setSelectedClientId(initialClientId);
      else if (initialStudentId) setSelectedStudentId(initialStudentId);
      else if (choices.length) {
        const first = choices[0];
        if (first.choiceType === "offline") { setSelectedClientId(first.id); setSelectedStudentId(first.linked_user_id || ""); }
        else setSelectedStudentId(first.id);
      }
      const selected = choices.find((item) => item.id === (initialClientId || initialStudentId)) || choices[0];
      if (selected?.choiceType === "account") setSelectedStudentRecords(selected.personal_records || {});
      if (selected?.choiceType === "offline" && selected.linked_user_id) setSelectedStudentId(selected.linked_user_id);
    } catch (err) {
      console.error("Erreur chargement élèves :", err);
    } finally {
      setFetchingStudents(false);
    }
  }

  useEffect(() => {
    queueMicrotask(fetchCoachStudents);
  }, []);

  useEffect(() => {
    if (!selectedStudentId) {
      setMovementHistory({});
      return undefined;
    }
    setMovementHistory({});
    let active = true;
    async function loadMovementHistory() {
      const { data, error } = await supabase
        .from("workout_logs")
        .select("completed_at, created_at, actual_performances, exercise_comments, programs(title, exercises(id, name, coach_comment))")
        .eq("user_id", selectedStudentId)
        .order("completed_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      if (!active) return;
      const grouped = groupProgressByMovement(collectSessionProgressRows(data || [], trackedMovements));
      setMovementHistory(Object.fromEntries(grouped.map((movement) => [normalizeMovementName(movement.name), movement])));
    }
    loadMovementHistory().catch((error) => {
      console.error("Erreur lors du chargement des dernières performances :", error);
      if (active) setMovementHistory({});
    });
    return () => { active = false; };
  }, [selectedStudentId, selectedClientId, trackedMovements]);

  useEffect(() => {
    if (!selectedStudentId && !selectedClientId) {
      setPreviousSessions([]);
      return undefined;
    }
    let active = true;
    setLoadingPreviousSessions(true);
    async function loadPreviousSessions() {
      const filters = [];
      if (selectedStudentId) {
        filters.push(`student_id.eq.${selectedStudentId}`, `user_id.eq.${selectedStudentId}`);
      }
      if (selectedClientId) filters.push(`coach_client_id.eq.${selectedClientId}`);
      const { data: programs, error: programsError } = await supabase
        .from("programs")
        .select("id, title, created_at, scheduled_at, user_id, student_id, coach_client_id, exercises(id, name, sets, reps, target_weight, coach_comment, order_index)")
        .or(filters.join(","))
        .order("created_at", { ascending: false })
        .limit(40);
      if (programsError) throw programsError;

      const { data: logs, error: logsError } = selectedStudentId
        ? await supabase
            .from("workout_logs")
            .select("id, program_id, completed_at, created_at, coach_reviewed, actual_performances")
            .eq("user_id", selectedStudentId)
            .order("completed_at", { ascending: false })
            .limit(40)
        : { data: [], error: null };
      if (logsError) throw logsError;
      if (!active) return;

      const sessions = (programs || []).map((program) => {
        const log = (logs || [])
          .filter((item) => item.program_id === program.id)
          .sort((a, b) => new Date(b.completed_at || b.created_at) - new Date(a.completed_at || a.created_at))[0] || null;
        const date = log?.completed_at || log?.created_at || program.scheduled_at || program.created_at;
        const exercises = [...(program.exercises || [])].sort((a, b) => (a.order_index ?? a.id) - (b.order_index ?? b.id));
        let rawPerformances = log?.actual_performances;
        if (typeof rawPerformances === "string") {
          try { rawPerformances = JSON.parse(rawPerformances); } catch { rawPerformances = []; }
        }
        const actualPerformances = Array.isArray(rawPerformances)
          ? rawPerformances
          : rawPerformances && typeof rawPerformances === "object" ? Object.values(rawPerformances) : [];
        return {
          id: program.id,
          title: program.title || "Séance",
          date,
          completed: Boolean(log),
          status: log ? (log.coach_reviewed ? "Réalisée · revue" : "À relire") : "À venir",
          actualPerformances,
          exercises,
        };
      });
      const programIds = new Set((programs || []).map((program) => program.id));
      for (const log of logs || []) {
        if (log.program_id && programIds.has(log.program_id)) continue;
        const raw = typeof log.actual_performances === "string"
          ? (() => { try { return JSON.parse(log.actual_performances); } catch { return []; } })()
          : log.actual_performances;
        const performances = Array.isArray(raw) ? raw : raw && typeof raw === "object" ? Object.values(raw) : [];
        const exercises = performances
          .map((item) => ({ name: String(item?.name || "").trim(), sets: String(item?.sets?.length || "") }))
          .filter((item) => item.name);
        sessions.push({
          id: log.id,
          title: "Séance libre",
          date: log.completed_at || log.created_at,
          completed: true,
          status: log.coach_reviewed ? "Réalisée · revue" : "À relire",
          actualPerformances: performances,
          exercises,
        });
      }
      sessions.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
      setPreviousSessions(sessions.slice(0, 5));
    }
    loadPreviousSessions()
      .catch((error) => {
        console.error("Erreur lors du chargement des séances précédentes :", error);
        if (active) setPreviousSessions([]);
      })
      .finally(() => { if (active) setLoadingPreviousSessions(false); });
    return () => { active = false; };
  }, [selectedStudentId, selectedClientId]);

  const handleStudentChange = (studentId) => {
    markUnsavedChanges();
    const isOffline = studentId.startsWith("offline:");
    const id = studentId.replace(/^(offline|account):/, "");
    const selectedChoice = students.find((student) => student.id === id);
    setSelectedStudentId(isOffline ? (selectedChoice?.linked_user_id || "") : id);
    setSelectedClientId(isOffline ? id : "");
    setSelectedStudentRecords(students.find((student) => student.id === id)?.personal_records || {});
  };

  const handleAddExercise = () => {
    markUnsavedChanges();
    setExercises([
      ...exercises,
      { name: "", sets: "3", reps: "10", target_weight: "", coach_comment: "", video_links: [], superset_group: null }
    ]);
  };

  const handleAddSupersetExercise = (index) => {
    markUnsavedChanges();
    const group = exercises[index].superset_group || `superset-${Date.now()}-${Math.random()}`;
    const updated = [...exercises];
    updated[index] = { ...updated[index], superset_group: group };
    const lastIndex = updated.reduce((last, exercise, current) => exercise.superset_group === group ? current : last, index);
    updated.splice(lastIndex + 1, 0, { name: "", sets: "3", reps: "10", target_weight: "", coach_comment: "", video_links: [], superset_group: group });
    setExercises(updated);
  };

  const handleRemoveExercise = (index) => {
    if (exercises.length === 1) return;
    markUnsavedChanges();
    const next = exercises.filter((_, i) => i !== index);
    const group = exercises[index].superset_group;
    if (group && next.filter((exercise) => exercise.superset_group === group).length === 1) {
      next.forEach((exercise) => { if (exercise.superset_group === group) exercise.superset_group = null; });
    }
    setExercises(next);
  };

  const handleMoveExercise = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= exercises.length) return;
    markUnsavedChanges();
    const updated = [...exercises];
    [updated[index], updated[target]] = [updated[target], updated[index]];
    setExercises(updated);
  };

  const handleExerciseChange = (index, field, value) => {
    markUnsavedChanges();
    const updated = [...exercises];
    const group = updated[index]?.superset_group;
    if (field === "sets" && group) {
      updated.forEach((exercise) => { if (exercise.superset_group === group) exercise.sets = value; });
    } else {
      updated[index][field] = value;
    }
    setExercises(updated);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedStudentId && !selectedClientId) {
      alert("Veuillez sélectionner un élève.");
      return;
    }

    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      const sessionTitle = title.trim() || `Séance du ${new Date().toLocaleDateString("fr-FR")}`;
      if (!title.trim()) setTitle(sessionTitle);

      // 1. Insertion dans 'programs' (avec uniquement les colonnes existantes dans le schéma)
      const { data: program, error: progErr } = await supabase
        .from("programs")
        .insert({
          title: sessionTitle,
          student_id: selectedStudentId || null,
          coach_client_id: selectedClientId || null,
          coach_id: user.id,
          scheduled_at: scheduledDate ? new Date(`${scheduledDate}T12:00:00`).toISOString() : null,
        })
        .select("id")
        .single();

      if (progErr) {
        console.error("Erreur insertion programme :", progErr);
        throw new Error(`Erreur programme: ${progErr.message}`);
      }

      // 2. Préparation des exercices
      let nextOrderIndex = 0;
      const orderByGroup = new Map();
      const setCountByGroup = new Map();
      exercises.forEach((exo) => { if (exo.superset_group && !setCountByGroup.has(exo.superset_group)) setCountByGroup.set(exo.superset_group, exo.sets); });
      const exercisesToInsert = exercises.map((exo, index) => {
        let order_index;
        if (exo.superset_group) {
          if (!orderByGroup.has(exo.superset_group)) orderByGroup.set(exo.superset_group, nextOrderIndex++);
          order_index = orderByGroup.get(exo.superset_group);
        } else order_index = nextOrderIndex++;
        const exerciseFormat = getExerciseFormat(exo.name);
        const isSpecial = exerciseFormat !== "standard";
        return {
          program_id: program.id,
          name: exo.name.trim() || `Exercice #${index + 1}`,
          sets: exerciseFormat === "tabata" ? String(exo.sets || "8") : isSpecial ? "1" : (exo.superset_group ? setCountByGroup.get(exo.superset_group) : exo.sets) ? String(exo.superset_group ? setCountByGroup.get(exo.superset_group) : exo.sets) : "3",
          reps: exo.reps ? String(exo.reps) : "10",
          target_weight: isSpecial ? null : exo.target_weight ? String(exo.target_weight) : null,
          coach_comment: exo.coach_comment ? exo.coach_comment.trim() : null,
          video_links: normalizeExerciseVideoLinks(exo.video_links),
          order_index
        };
      });

      // 3. Insertion des exercices dans 'exercises'
      const { error: exoErr } = await supabase
        .from("exercises")
        .insert(exercisesToInsert);

      if (exoErr) {
        console.error("Erreur insertion exercices :", exoErr);
        throw new Error(`Erreur exercices: ${exoErr.message}`);
      }

      await sendPushNotificationSignal("session_created", program.id);
      hasUnsavedChangesRef.current = false;
      if (draftKeyRef.current) window.sessionStorage.removeItem(draftKeyRef.current);
      window.location.assign(studentDashboardPathRef.current);
    } catch (err) {
      console.error("Erreur soumission :", err);
      alert(err.message || "Erreur lors de la création de la séance.");
    } finally {
      setLoading(false);
    }
  };

  if (fetchingStudents) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
      </div>
    );
  }

  const showAnySidePanel = showStudentProgress || showPreviousSessions;
  const showBothSidePanels = showStudentProgress && showPreviousSessions;
  const trackedMovementsWithHistory = trackedMovements.filter((movement) =>
    (movementHistory[normalizeMovementName(movement)]?.rows?.length || 0) > 0
  );
  const outerGridClass = !showAnySidePanel
    ? ""
    : showBothSidePanels
      ? "grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,0.8fr)_minmax(400px,1.4fr)_minmax(0,0.8fr)]"
      : "grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]";
  const creationColumnClass = `${mobilePanel === "creation" ? "" : "hidden lg:block"} ${showAnySidePanel ? `min-w-0 ${showBothSidePanels || showPreviousSessions ? "lg:order-2" : "lg:order-1"}` : ""}`;
  const progressColumnClass = `${showBothSidePanels ? "lg:order-3" : "lg:order-2"} vip-sticky-below-nav ${mobilePanel === "progress" ? "" : "hidden lg:block"}`;
  const sessionsColumnClass = `lg:order-1 vip-sticky-below-nav ${mobilePanel === "sessions" ? "" : "hidden lg:block"}`;
  const mobileTabClass = (panel) => `flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-[11px] font-bold transition ${mobilePanel === panel ? "bg-amber-400 text-slate-950" : "text-slate-300 hover:bg-slate-800"}`;

  return (
    <div className={`min-h-screen bg-slate-950 text-slate-100 font-sans p-4 sm:p-6 pb-24 mx-auto ${showAnySidePanel ? (showBothSidePanels ? "max-w-[1900px]" : "max-w-[1600px]") : "max-w-3xl"}`}>
      <nav className="vip-mobile-panel-tabs sticky z-30 mb-4 grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-slate-950/95 p-1 shadow-xl backdrop-blur lg:hidden" aria-label="Vues de création">
        <button type="button" className={mobileTabClass("creation")} aria-pressed={mobilePanel === "creation"} onClick={() => { setMobilePanel("creation"); setShowStudentProgress(false); setShowPreviousSessions(false); }}><Dumbbell className="h-3.5 w-3.5" />Séance</button>
        <button type="button" className={mobileTabClass("sessions")} aria-pressed={mobilePanel === "sessions"} onClick={() => { setMobilePanel("sessions"); setShowPreviousSessions(true); setShowStudentProgress(false); }}><CalendarDays className="h-3.5 w-3.5" />Historique</button>
        <button type="button" className={mobileTabClass("progress")} aria-pressed={mobilePanel === "progress"} onClick={() => { setMobilePanel("progress"); setShowStudentProgress(true); setShowPreviousSessions(false); }}><History className="h-3.5 w-3.5" />Suivi</button>
      </nav>
      <div className={outerGridClass}>
      <div className={creationColumnClass}>
      <button
        type="button"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (loading) return;
          if (hasUnsavedChangesRef.current && !window.confirm("Des modifications ne sont pas enregistrées. Quitter cette page et les perdre ?")) return;
          hasUnsavedChangesRef.current = false;
          if (draftKeyRef.current) window.sessionStorage.removeItem(draftKeyRef.current);
          window.location.assign(studentDashboardPathRef.current);
        }}
        className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-amber-400 mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Retour au dossier élève</span>
      </button>

      <div className="vip-calendar-shell mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 p-5 sm:p-6">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 bg-amber-400/10 px-2.5 py-1 rounded-full border border-amber-400/20">
            {sourceProgramId ? "Dupliquer une séance" : "Nouveau Programme"}
          </span>
          <h1 className="text-2xl font-black text-white mt-2">Créer une séance</h1>
        </div>
        <div className="hidden items-center gap-2 lg:flex" aria-label="Panneaux complémentaires">
          <button type="button" role="switch" aria-checked={showPreviousSessions} aria-label="Afficher l’historique des séances" onClick={() => setShowPreviousSessions((current) => !current)} className={`group inline-flex min-h-12 items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition ${showPreviousSessions ? "border-sky-300/40 bg-sky-400/10 text-sky-100 shadow-[0_0_24px_-12px_rgba(56,189,248,.7)]" : "border-slate-700 bg-slate-950/60 text-slate-300 hover:border-sky-300/40"}`}>
            <CalendarDays className="h-4 w-4 text-sky-300" /><span className="text-xs font-bold">Historique</span>
            <span aria-hidden="true" className={`relative h-6 w-11 rounded-full border transition-colors ${showPreviousSessions ? "border-sky-300 bg-sky-400/70" : "border-slate-600 bg-slate-800"}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${showPreviousSessions ? "translate-x-[1.25rem]" : "translate-x-0.5"}`} /></span>
          </button>
          <button type="button" role="switch" aria-checked={showStudentProgress} aria-label="Afficher le suivi de l’élève" onClick={() => setShowStudentProgress((current) => !current)} className={`group inline-flex min-h-12 items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition ${showStudentProgress ? "border-amber-300/40 bg-amber-400/10 text-amber-100 shadow-[0_0_24px_-12px_rgba(251,191,36,.7)]" : "border-slate-700 bg-slate-950/60 text-slate-300 hover:border-amber-300/40"}`}>
            <History className="h-4 w-4 text-amber-300" /><span className="text-xs font-bold">Suivi élève</span>
            <span aria-hidden="true" className={`relative h-6 w-11 rounded-full border transition-colors ${showStudentProgress ? "border-amber-300 bg-amber-400/70" : "border-slate-600 bg-slate-800"}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${showStudentProgress ? "translate-x-[1.25rem]" : "translate-x-0.5"}`} /></span>
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} onInputCapture={markUnsavedChanges} onChangeCapture={markUnsavedChanges} className="space-y-6">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">
              Attribuer à l&apos;élève
            </label>
            <select
              value={selectedClientId ? `offline:${selectedClientId}` : selectedStudentId ? `account:${selectedStudentId}` : ""}
              onChange={(e) => handleStudentChange(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400"
            >
              {students.map((s) => (
                <option key={`${s.choiceType}:${s.id}`} value={`${s.choiceType}:${s.id}`}>
                  {s.full_name || s.email}{s.choiceType === "offline" ? " · sans compte" : ""}
                </option>
              ))}
            </select>
          </div>

          {PERSONAL_RECORD_EXERCISES.some(({ key }) => hasPersonalRecord(getPersonalRecord(selectedStudentRecords, key))) && (
            <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-3" aria-label="Records personnels de l’élève">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-amber-300">Records personnels de l’élève</p>
              <div className="flex flex-wrap gap-1.5">
                {PERSONAL_RECORD_EXERCISES.filter(({ key }) => hasPersonalRecord(getPersonalRecord(selectedStudentRecords, key))).map((lift) => {
                  const record = getPersonalRecord(selectedStudentRecords, lift.key);
                  return <span key={lift.key} className="rounded-lg border border-slate-800 bg-slate-950/70 px-2 py-1 text-[10px] text-slate-200"><strong>{lift.label}</strong>{record.weight && ` · ${record.weight} kg`}{record.reps && ` × ${record.reps} reps`}</span>;
                })}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">
              Titre de la séance
            </label>
            <input
              type="text"
              placeholder="Ex: Séance Pecs / Triceps"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <p className="block text-xs font-bold uppercase text-slate-400 mb-1.5">
              Date prévue <span className="font-normal normal-case text-slate-500">(facultatif)</span>
            </p>
            <DatePickerField
              id="scheduled-at"
              label="Date prévue"
              value={scheduledDate}
              onChange={(value) => { setScheduledDate(value); markUnsavedChanges(); }}
              placeholder="Choisir une date"
            />
            <p className="mt-1.5 text-[11px] text-slate-500">La séance apparaîtra dans l’agenda à cette date.</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <Dumbbell className="w-4 h-4 text-amber-400" />
              <span>Exercices ({exercises.length})</span>
            </h2>
            <button
              type="button"
              onClick={handleAddExercise}
              className="text-xs font-bold text-amber-400 hover:text-amber-300 bg-amber-400/10 hover:bg-amber-400/20 px-3 py-1.5 rounded-xl border border-amber-400/20 flex items-center gap-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Ajouter un exercice</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-3">
          {exercises.map((exo, index) => {
            const personalRecord = findPersonalRecord(exo.name, selectedStudentRecords);
            const exerciseFormat = getExerciseFormat(exo.name);
            const isSpecial = exerciseFormat !== "standard";
            const isTabata = exerciseFormat === "tabata";
            const previousMovement = movementHistory[normalizeMovementName(exo.name)];
            return (
            <div
              key={index}
              className={`rounded-2xl border p-4 sm:p-5 space-y-3 relative ${exo.superset_group ? "border-violet-400/50 bg-violet-500/10" : exerciseFormat === "warmup" ? "border-cyan-400/40 bg-cyan-500/10" : exerciseFormat === "wod" ? "border-orange-400/40 bg-orange-500/10" : exerciseFormat === "tabata" ? "border-fuchsia-400/40 bg-fuchsia-500/10" : "border-blue-400/40 bg-blue-950/35"} ${exo.superset_group ? "w-[calc(50%-0.375rem)] min-w-0" : "w-full"}`}
            >
              <div className="flex justify-between items-center pb-2 border-b border-slate-800/80">
                <span className="text-xs font-bold text-amber-400">{exo.superset_group ? "Superset · " : "Exercice · "}{index + 1}</span>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => handleMoveExercise(index, -1)} disabled={index === 0} aria-label="Monter ce bloc" title="Monter ce bloc" className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:border-amber-400/50 hover:text-amber-300 disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button type="button" onClick={() => handleMoveExercise(index, 1)} disabled={index === exercises.length - 1} aria-label="Descendre ce bloc" title="Descendre ce bloc" className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:border-amber-400/50 hover:text-amber-300 disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                  <button type="button" onClick={() => handleAddSupersetExercise(index)} title="Ajouter un exercice à côté dans un superset" aria-label="Ajouter un exercice au superset" className="rounded-full border border-amber-400/30 p-1.5 text-amber-300 hover:bg-amber-400/10"><Plus className="h-3.5 w-3.5" /></button>
                {exercises.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveExercise(index)}
                    className="text-slate-500 hover:text-rose-400 p-1 transition-colors"
                    title="Supprimer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="relative sm:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Nom de l&apos;exercice
                  </label>
                  <MovementPicker
                    value={exo.name}
                    movements={trackedMovements}
                    placeholder="Ex: Développé couché"
                    onChange={(value) => handleExerciseChange(index, "name", value)}
                    required
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                  <p className="mt-1 text-[10px] text-slate-500">Le suivi reprend uniquement les mouvements du catalogue coach.</p>
                  {previousMovement?.rows?.length > 0 && <div className="relative mt-2">
                    <button type="button" onClick={() => setOpenMovementHistory((current) => current === index ? null : index)} aria-expanded={openMovementHistory === index} className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/25 bg-sky-400/5 px-2.5 py-1.5 text-[10px] font-bold text-sky-200 hover:bg-sky-400/10">
                      <History className="h-3.5 w-3.5" />Historique · {Math.min(5, previousMovement.rows.length)} dernières performances
                    </button>
                    {openMovementHistory === index && <div role="status" className="absolute left-0 top-full z-30 mt-2 w-full max-w-lg rounded-xl border border-sky-300/30 bg-slate-950/95 p-3 text-[10px] text-slate-200 shadow-2xl shadow-sky-950/40 backdrop-blur">
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <p className="font-black uppercase tracking-wide text-sky-200">{previousMovement.name}</p>
                        {previousMovement.maxWeight !== null && <span className="text-amber-300">Max saisie · {previousMovement.maxWeight} kg</span>}
                        <button type="button" onClick={() => setOpenMovementHistory(null)} className="rounded px-1 text-slate-400 hover:text-white" aria-label="Fermer l’historique">×</button>
                      </div>
                      <ul className="space-y-1.5">{previousMovement.rows.slice(0, 5).map((row, historyIndex) => <li key={`${row.date}-${historyIndex}`} className="rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-2">
                        <span className="font-bold text-white">{row.displayDate || "Date inconnue"}</span>{row.session ? <span className="text-slate-400"> · {row.session}</span> : null}
                        <span className="block mt-0.5 text-slate-300">{row.sets || "—"}{row.weights && row.weights !== "—" ? ` · ${row.weights} kg` : ""}</span>
                        {row.note && <span className="mt-0.5 block whitespace-pre-wrap text-slate-400">{row.note}</span>}
                      </li>)}</ul>
                    </div>}
                  </div>}
                </div>

                <div className="sm:col-span-2"><ExerciseVideoLinksEditor links={exo.video_links || []} onChange={(links) => handleExerciseChange(index, "video_links", links)} /></div>

                {isTabata ? <div><label className="block text-[10px] font-bold uppercase text-fuchsia-200 mb-1">Nombre de tours</label><input type="number" min="1" value={exo.sets} onChange={(e) => handleExerciseChange(index, "sets", e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" /></div> : !isSpecial && <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    {exo.superset_group ? "Séries (communes au superset)" : "Séries"}
                  </label>
                  <input
                    type="text"
                    placeholder="3"
                    value={exo.sets}
                    onChange={(e) => handleExerciseChange(index, "sets", e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                </div>}

                {isTabata ? <div className="sm:col-span-2 space-y-2 rounded-xl border border-fuchsia-300/20 bg-fuchsia-950/20 p-3"><p className="text-[10px] font-black uppercase tracking-wide text-fuchsia-200">Paramètres Tabata</p><div className="grid grid-cols-2 gap-2"><label className="text-[9px] uppercase text-slate-400">Travail (sec)<input type="number" min="1" value={parseTabataDetails(exo.reps).work} onChange={(e) => handleExerciseChange(index, "reps", serializeTabataDetails({...parseTabataDetails(exo.reps), work:e.target.value}))} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-xs text-white" /></label><label className="text-[9px] uppercase text-slate-400">Repos (sec)<input type="number" min="0" value={parseTabataDetails(exo.reps).rest} onChange={(e) => handleExerciseChange(index, "reps", serializeTabataDetails({...parseTabataDetails(exo.reps), rest:e.target.value}))} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-xs text-white" /></label></div><label className="block text-[9px] uppercase text-slate-400">Description des exercices<textarea rows={2} value={parseTabataDetails(exo.reps).description} onChange={(e) => handleExerciseChange(index, "reps", serializeTabataDetails({...parseTabataDetails(exo.reps), description:e.target.value}))} placeholder="Décrire le ou les exercices à réaliser" className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-xs text-white" /></label></div> : <div className={isSpecial ? "sm:col-span-2" : ""}>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    {exerciseFormat === "wod" ? "Contenu du WOD" : exerciseFormat === "warmup" ? "Détails de l’échauffement" : "Répétitions / Durée"}
                  </label>
                  {isSpecial ? <textarea rows={3} placeholder={exerciseFormat === "wod" ? "Décrivez le format et le contenu du WOD" : "Décrivez l’échauffement"} value={exo.reps} onChange={(e) => handleExerciseChange(index, "reps", e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400 resize-y" /> : <input type="text" placeholder="Ex: 10-12 ou 45s" value={exo.reps} onChange={(e) => handleExerciseChange(index, "reps", e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400" />}
                </div>}

                {!isSpecial && <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Poids cible (kg) - Optionnel
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 60"
                    value={exo.target_weight}
                    onChange={(e) => handleExerciseChange(index, "target_weight", e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                  {personalRecord && (
                    <div className="mt-1.5 text-[10px]">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                        <span className="text-slate-400">1RM : {personalRecord.weight && `${personalRecord.weight} kg`}{personalRecord.weight && personalRecord.reps && " · "}{personalRecord.reps && `${personalRecord.reps} reps`}</span>
                        {personalRecord.weight && <button type="button" onClick={() => handleExerciseChange(index, "target_weight", String(personalRecord.weight))} className="font-bold text-amber-300 hover:text-amber-200">Utiliser le record</button>}
                        {Number.isFinite(Number.parseFloat(String(personalRecord.weight || "").replace(",", "."))) && Number.parseFloat(String(personalRecord.weight || "").replace(",", ".")) > 0 && [60, 70, 80, 90, 100].map((percentage) => {
                          const targetWeight = Number((Number.parseFloat(String(personalRecord.weight).replace(",", ".")) * percentage / 100).toFixed(1));
                          return <button key={percentage} type="button" onClick={() => handleExerciseChange(index, "target_weight", String(targetWeight))} className="rounded-lg border border-amber-400/20 bg-amber-400/5 px-2 py-1 font-bold text-amber-200 transition hover:border-amber-300/50 hover:bg-amber-400/15" title={`Remplir la charge à ${percentage}% du 1RM`}>{percentage}%</button>;
                        })}
                      </div>
                    </div>
                  )}
                </div>}

                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1 flex items-center gap-1">
                    <MessageSquare className="w-3 h-3 text-amber-400" />
                    <span>Consignes & Remarques du coach</span>
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Ex: Tempo 3-0-1, bien contrôler la descente."
                    value={exo.coach_comment}
                    onChange={(e) => handleExerciseChange(index, "coach_comment", e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-amber-400 resize-none"
                  />
                </div>
              </div>
            </div>
          );
          })}
          </div>
          <button
            type="button"
            onClick={handleAddExercise}
            className="w-full text-xs font-bold text-amber-400 hover:text-amber-300 bg-amber-400/10 hover:bg-amber-400/20 px-3 py-2.5 rounded-xl border border-amber-400/20 flex items-center justify-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Ajouter un nouvel exercice</span>
          </button>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold p-3.5 rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg transition-all disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>Enregistrer la séance</span>
            </>
          )}
        </button>
      </form>
      </div>
      {showStudentProgress && (
        <aside className={`vip-calendar-shell min-w-0 rounded-2xl border border-slate-800 p-4 sm:p-5 lg:sticky ${progressColumnClass}`}>
          <header className="mb-4 border-b border-slate-700/70 pb-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">Suivi en parallèle</p>
            <h2 className="mt-1 text-lg font-black text-white">{students.find((student) => student.id === (selectedClientId || selectedStudentId))?.full_name || "Élève sélectionné"}</h2>
            <p className="mt-1 text-[11px] text-slate-400">Recherchez un mouvement pour consulter ses dernières performances sans quitter la séance.</p>
          </header>
          <label className="mb-2 block text-[10px] font-bold uppercase tracking-wide text-slate-400">Rechercher un mouvement</label>
          <MovementPicker
            value={progressMovementSearch}
            onChange={setProgressMovementSearch}
            movements={trackedMovementsWithHistory}
            placeholder="Nom du mouvement"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white"
          />
          <div className="mt-4 space-y-4">
            {trackedMovementsWithHistory.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-700 p-4 text-center text-xs text-slate-400">Aucun mouvement suivi avec un historique enregistré pour cet élève.</p>
            ) : (
              Object.entries(
                trackedMovementsWithHistory
                  .filter((movement) => !normalizeMovementName(progressMovementSearch) || normalizeMovementName(movement).includes(normalizeMovementName(progressMovementSearch)))
                  .reduce((groups, movement) => {
                    const mapEntry = Object.entries(movementCategoryMap).find(([name]) => normalizeMovementName(name) === normalizeMovementName(movement));
                    const category = mapEntry?.[1] || "Non classés";
                    if (!groups[category]) groups[category] = [];
                    groups[category].push(movement);
                    return groups;
                  }, {})
              ).map(([category, categoryMovements]) => (
                <section key={category} className="space-y-2">
                  <h3 className="rounded-lg border border-violet-400/20 bg-violet-400/5 px-3 py-2 text-[10px] font-black uppercase tracking-wide text-violet-200">{category}</h3>
                  {categoryMovements.map((movement) => {
                    const history = movementHistory[normalizeMovementName(movement)];
                    return (
                      <details key={movement} className="rounded-xl border border-slate-700/80 bg-slate-950/60">
                        <summary className="cursor-pointer list-none rounded-xl px-3 py-2.5 text-xs font-bold text-white hover:bg-white/5">{movement}<span className="float-right text-[10px] font-medium text-slate-400">{history?.rows?.length || 0} séances</span></summary>
                        {history?.rows?.length ? (
                          <div className="space-y-2 border-t border-slate-800 px-3 py-3">
                            {history.maxWeight !== null && <p className="text-[10px] font-bold text-amber-300">Charge max saisie · {history.maxWeight} kg</p>}
                            <ul className="space-y-1.5">{history.rows.slice(0, 5).map((row, index) => <li key={row.date + "-" + index} className="rounded-lg bg-slate-900/80 px-2.5 py-2 text-[10px] text-slate-300"><strong className="text-white">{row.displayDate || "Date inconnue"}</strong>{row.session ? " · " + row.session : ""}<span className="mt-0.5 block">{row.sets || "—"}{row.weights && row.weights !== "—" ? " · " + row.weights + " kg" : ""}</span>{row.note && <span className="mt-0.5 block whitespace-pre-wrap text-slate-400">{row.note}</span>}</li>)}</ul>
                          </div>
                        ) : <p className="border-t border-slate-800 px-3 py-3 text-[10px] text-slate-500">Aucun historique de séance disponible pour ce mouvement.</p>}
                      </details>
                    );
                  })}
                </section>
              ))
            )}
          </div>
        </aside>
      )}
      {showPreviousSessions && (
        <aside className={`vip-calendar-shell min-w-0 rounded-2xl border border-slate-800 p-4 sm:p-5 lg:sticky ${sessionsColumnClass}`}>
          <header className="mb-4 border-b border-slate-700/70 pb-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-sky-300">Repères avant la séance</p>
            <h2 className="mt-1 flex items-center gap-2 text-lg font-black text-white"><ClipboardList className="h-5 w-5 text-sky-300" />Séances récentes</h2>
            <p className="mt-1 text-[11px] text-slate-400">Les cinq séances les plus récentes de l’élève.</p>
          </header>
          {loadingPreviousSessions ? (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-950/50 p-5 text-xs text-slate-400"><Loader2 className="h-4 w-4 animate-spin" />Chargement…</div>
          ) : previousSessions.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-700 p-4 text-center text-xs text-slate-400">Aucune séance précédente à afficher.</p>
          ) : (
            <ol className="space-y-3">
              {previousSessions.map((session) => (
                <li key={session.id}>
                  <article className="overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950/60 transition hover:border-sky-400/40">
                    <button
                      type="button"
                      aria-expanded={expandedPreviousSessionId === session.id}
                      aria-controls={`previous-session-${session.id}`}
                      onClick={() => setExpandedPreviousSessionId((current) => current === session.id ? null : session.id)}
                      className="block w-full p-3 text-left"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-xs font-bold text-white">{session.title}</h3>
                          <p className="mt-1 text-[10px] text-slate-400">{session.date ? new Date(session.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "Date inconnue"}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className={`rounded-full border px-2 py-0.5 text-[9px] font-bold ${session.completed ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-300" : "border-amber-400/25 bg-amber-400/10 text-amber-300"}`}>{session.status}</span>
                          {expandedPreviousSessionId === session.id ? <ChevronUp className="h-4 w-4 text-sky-300" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
                        </div>
                      </div>
                      {session.exercises.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {session.exercises.slice(0, 5).map((exercise, index) => (
                            <span key={exercise.id || `${exercise.name}-${index}`} className={`rounded-md border px-2 py-1 text-[10px] ${session.exercises.filter((item) => item.order_index === exercise.order_index).length > 1 ? "border-violet-400/30 bg-violet-500/10 text-violet-100" : "border-blue-400/20 bg-blue-500/10 text-blue-100"}`}>
                              <strong>{exercise.name}</strong>{session.exercises.filter((item) => item.order_index === exercise.order_index).length > 1 && <span className="ml-1 rounded bg-violet-400/15 px-1 text-[8px] font-black text-violet-200">Superset</span>}{exercise.sets && exercise.reps ? <span className="ml-1 text-slate-400">{exercise.sets}×{exercise.reps}</span> : ""}
                            </span>
                          ))}
                          {session.exercises.length > 5 && <span className="self-center text-[10px] text-slate-500">+{session.exercises.length - 5}</span>}
                        </div>
                      ) : <p className="mt-2 text-[10px] text-slate-500">Aucun exercice renseigné</p>}
                      <span className="mt-2 block text-[9px] font-bold uppercase tracking-wide text-sky-300">{expandedPreviousSessionId === session.id ? "Masquer le détail" : session.completed ? "Dérouler le résumé" : "Voir le contenu prévu"}</span>
                    </button>
                    {expandedPreviousSessionId === session.id && (
                      <div id={`previous-session-${session.id}`} className="space-y-2 border-t border-slate-800 bg-slate-900/50 p-3">
                        {session.completed && session.actualPerformances?.length ? session.actualPerformances.map((performance, index) => {
                          const name = String(performance?.name || session.exercises.find((exercise) => String(exercise.id) === String(performance?.exercise_id))?.name || `Exercice ${index + 1}`);
                          const prescribed = session.exercises.find((exercise) => String(exercise.id) === String(performance?.exercise_id) || normalizeMovementName(exercise.name) === normalizeMovementName(name));
                          const sets = Array.isArray(performance?.sets) ? performance.sets : [];
                          return (
                            <div key={performance?.exercise_id || `${name}-${index}`} className="rounded-lg border border-slate-700 bg-slate-950/70 p-2.5">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <strong className="text-xs text-white">{name}</strong>
                                {prescribed && <span className="text-[10px] text-slate-400">Prévu : {prescribed.sets} × {prescribed.reps}{prescribed.target_weight ? ` · ${prescribed.target_weight} kg` : ""}</span>}
                              </div>
                              {sets.length ? (
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {sets.map((set, setIndex) => (
                                    <span key={setIndex} className={`rounded-md border px-2 py-1 text-[10px] ${set.completed ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-100" : "border-slate-700 bg-slate-900 text-slate-300"}`}>
                                      Série {set.set_index || setIndex + 1} · {set.reps || "—"} reps{set.weight ? ` · ${set.weight} kg` : ""}
                                    </span>
                                  ))}
                                </div>
                              ) : <p className="mt-2 text-[10px] text-slate-400">Aucun détail de série enregistré.</p>}
                              {performance?.comment && <p className="mt-2 whitespace-pre-wrap text-[10px] text-slate-400">{performance.comment}</p>}
                            </div>
                          );
                        }) : session.exercises.length ? session.exercises.map((exercise, index) => (
                          <div key={exercise.id || `${exercise.name}-${index}`} className="rounded-lg border border-slate-700 bg-slate-950/70 p-2.5">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <strong className="text-xs text-white">{exercise.name}</strong>
                              <span className="text-[10px] text-slate-400">Prévu : {exercise.sets || "—"} × {exercise.reps || "—"}{exercise.target_weight ? ` · ${exercise.target_weight} kg` : ""}</span>
                            </div>
                            {exercise.coach_comment && <p className="mt-1 whitespace-pre-wrap text-[10px] text-slate-400">{exercise.coach_comment}</p>}
                            {session.completed && exercise.sets && <p className="mt-1 text-[10px] text-slate-500">{exercise.sets} série(s) réalisées</p>}
                          </div>
                        )) : <p className="text-[10px] text-slate-400">Aucun détail de séance disponible.</p>}
                      </div>
                    )}
                  </article>
                </li>
              ))}
            </ol>
          )}
        </aside>
      )}
      </div>
    </div>
  );
}

export default function NewProgramPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
      </div>
    }>
      <NewProgramForm />
    </Suspense>
  );
}
