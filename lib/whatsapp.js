export function getWhatsAppUrl(phone, message) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length < 8) return "";
  const query = message ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${digits}${query}`;
}
