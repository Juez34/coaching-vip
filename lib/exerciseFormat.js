export function getExerciseFormat(name = "") {
  const normalized = String(name)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (normalized.includes("wod")) return "wod";
  if (normalized.includes("echauffement")) return "warmup";
  return "standard";
}

export function isOpenFormatExercise(name = "") {
  return getExerciseFormat(name) !== "standard";
}
