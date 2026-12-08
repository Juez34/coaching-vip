export function normalizeExerciseVideoLinks(value) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const rawUrl = typeof item === "string" ? item : item?.url;
    const url = typeof rawUrl === "string" ? rawUrl.trim() : "";
    if (!url) return [];
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return [];
      const rawLabel = typeof item === "object" && item ? item.label : "";
      return [{ label: typeof rawLabel === "string" ? rawLabel.trim() : "", url: parsed.href }];
    } catch {
      return [];
    }
  });
}
