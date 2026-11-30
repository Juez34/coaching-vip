export function normalizeMovementName(value = "") {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function parseJson(value) {
  if (typeof value !== "string") return value;
  try { return JSON.parse(value); } catch { return null; }
}

function displayDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("fr-FR");
}

function totalNumericReps(sets) {
  return sets.reduce((sum, set) => {
    const value = String(set?.reps ?? "").trim();
    if (/^\d+(?:[.,]\d+)?$/.test(value)) return sum + Number(value.replace(",", "."));
    const split = value.match(/^\d+(?:[.,]\d+)?(?:\s*[+/]\s*\d+(?:[.,]\d+)?)+$/);
    if (split) return sum + value.split(/[+/]/).reduce((partSum, part) => partSum + Number(part.replace(",", ".").trim()), 0);
    return sum;
  }, 0);
}

function performanceItems(raw) {
  const parsed = parseJson(raw);
  if (Array.isArray(parsed)) return parsed;
  if (parsed && typeof parsed === "object") return Object.values(parsed).filter((item) => item && typeof item === "object");
  return [];
}

export function collectSessionProgressRows(logs = [], trackedMovements = null) {
  const allowed = trackedMovements ? new Set(trackedMovements.map(normalizeMovementName)) : null;
  const rows = [];
  for (const log of logs) {
    const program = Array.isArray(log.programs) ? log.programs[0] : log.programs;
    const exercises = program?.exercises || [];
    const exerciseComments = parseJson(log.exercise_comments) || {};
    for (const performance of performanceItems(log.actual_performances)) {
      const exercise = exercises.find((item) => String(item.id) === String(performance.exercise_id) || normalizeMovementName(item.name) === normalizeMovementName(performance.name));
      const sets = (Array.isArray(performance.sets) ? performance.sets : []).filter((set) => set && (set.completed || (set.reps && set.reps !== "-") || set.weight));
      const weights = [...new Set(sets.map((set) => String(set.weight || "").trim()).filter(Boolean))];
      const reps = sets.map((set) => String(set.reps || "").trim()).filter((value) => value && value !== "-");
      const name = String(exercise?.name || performance.name || "").trim();
      if (!name || (allowed && !allowed.has(normalizeMovementName(name)))) continue;
      const date = log.completed_at || log.created_at;
      rows.push({
        movement: name,
        normalizedMovement: normalizeMovementName(name),
        date,
        displayDate: displayDate(date),
        session: program?.title || "Séance libre",
        sets: sets.length ? `${sets.length} × ${[...new Set(reps)].join(" / ") || exercise?.reps || "—"}` : "—",
        repetitions: reps.join(" / ") || "—",
        totalReps: totalNumericReps(sets) || "—",
        weights: weights.join(" / ") || "—",
        note: performance.comment || exerciseComments[performance.exercise_id] || exercise?.coach_comment || "",
        status: "Réalisée",
      });
    }
  }
  return rows.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
}

export function collectPlannedProgressRows(programs = [], trackedMovements = null) {
  const allowed = trackedMovements ? new Set(trackedMovements.map(normalizeMovementName)) : null;
  return programs.flatMap((program) => (program.exercises || []).map((exercise) => {
    const date = program.scheduled_at || program.created_at;
    return {
      movement: String(exercise.name || "").trim(),
      normalizedMovement: normalizeMovementName(exercise.name),
      date,
      displayDate: displayDate(date),
      session: program.title || "Séance",
      sets: `${exercise.sets || "—"} × ${exercise.reps || "—"}`,
      repetitions: exercise.reps || "—",
      totalReps: "—",
      weights: exercise.target_weight || "—",
      note: exercise.coach_comment || "",
      status: "À faire",
    };
  }).filter((row) => row.movement && (!allowed || allowed.has(row.normalizedMovement))));
}

export function groupProgressByMovement(rows = []) {
  const grouped = new Map();
  for (const row of rows) {
    if (!grouped.has(row.normalizedMovement)) grouped.set(row.normalizedMovement, { name: row.movement, rows: [], maxWeight: null });
    const movement = grouped.get(row.normalizedMovement);
    movement.rows.push(row);
    if (row.status !== "Réalisée") continue;
    const match = row.weights.match(/^\s*(\d+(?:[.,]\d+)?)\s*(?:kg)?\s*$/i);
    const weight = match ? Number(match[1].replace(",", ".")) : null;
    if (weight !== null && (movement.maxWeight === null || weight > movement.maxWeight)) movement.maxWeight = weight;
  }
  return [...grouped.values()].sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

function safeCsvCell(value) {
  let text = String(value ?? "");
  if (/^[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function progressRowsToCsv(rows = []) {
  const headers = ["Statut", "Mouvement", "Date", "Séance", "Séries × répétitions", "Répétitions saisies", "Total répétitions numériques", "Poids par série / cible (kg)", "Note / tempo"];
  return [headers, ...rows.map((row) => [row.status, row.movement, row.displayDate, row.session, row.sets, row.repetitions, row.totalReps, row.weights, row.note])]
    .map((line) => line.map(safeCsvCell).join(";"))
    .join("\r\n");
}
