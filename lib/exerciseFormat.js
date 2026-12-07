export function getExerciseFormat(name = "") {
  const normalized = String(name).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (normalized.includes("tabata")) return "tabata";
  if (normalized.includes("wod")) return "wod";
  if (["echauffement", "warm up", "warm-up", "warmup", "mobilite", "mobility"].some((keyword) => normalized.includes(keyword))) return "warmup";
  return "standard";
}
export function isOpenFormatExercise(name = "") { return getExerciseFormat(name) !== "standard"; }
const TABATA_PREFIX = "TABATA::";
export function parseTabataDetails(value = "") {
  const text = String(value || "");
  if (text.startsWith(TABATA_PREFIX)) {
    try { const parsed = JSON.parse(text.slice(TABATA_PREFIX.length)); return { work: String(parsed.work ?? 20), rest: String(parsed.rest ?? 10), description: String(parsed.description ?? "") }; } catch {}
  }
  return { work: "20", rest: "10", description: "" };
}
export function serializeTabataDetails(details = {}) { return TABATA_PREFIX + JSON.stringify({ work: String(details.work ?? 20), rest: String(details.rest ?? 10), description: String(details.description ?? "") }); }
