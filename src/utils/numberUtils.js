/**
 * Normalizes decimal numeric input so both German comma (",") and dot (".")
 * can be typed smoothly, while canonicalizing the stored value to decimal-dot (".").
 */
export function normalizeDecimalInput(raw, { allowNegative = false } = {}) {
  let s = String(raw ?? "").replace(/,/g, ".");
  let negative = false;
  if (allowNegative && s.startsWith("-")) {
    negative = true;
    s = s.slice(1);
  }
  s = s.replace(/[^0-9.]/g, "");
  const firstDot = s.indexOf(".");
  if (firstDot !== -1) {
    s = s.slice(0, firstDot + 1) + s.slice(firstDot + 1).replace(/\./g, "");
  }
  return negative ? `-${s}` : s;
}
