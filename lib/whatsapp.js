export function normalizeInternationalPhone(phone) {
  return String(phone || "").trim().replace(/[\s().-]/g, "");
}

export function isValidInternationalPhone(phone) {
  const value = normalizeInternationalPhone(phone);
  return !value || /^\+[1-9]\d{7,14}$/.test(value);
}

export function getWhatsAppUrl(phone, message) {
  const value = normalizeInternationalPhone(phone);
  if (!/^\+[1-9]\d{7,14}$/.test(value)) return "";
  const query = message ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${value.slice(1)}${query}`;
}
