export function dice(raw: unknown) {
  if (typeof raw !== "string" || raw.length > 100) return null;
  const s = raw.toLowerCase().replace(/[dkд]/g, "к").replace(/\s+/g, "");
  if (
    !/^(?:[1-9]\d?)?к(?:100|20|12|10|8|6|4|3|2)(?:\+(?:[1-9]\d?)?к(?:100|20|12|10|8|6|4|3|2))*(?:[+-]\d{1,3})?$/.test(
      s,
    )
  )
    return null;
  const bonus = Number(s.match(/[+-]\d+$/)?.[0] ?? 0);
  const groups = s
    .replace(/[+-]\d+$/, "")
    .split("+")
    .map((part) => {
      const [n, d] = part.split("к"),
        count = Number(n || 1);
      return { count, sides: Number(d), label: count + "к" + d };
    });
  if (groups.length > 11 || groups.reduce((a, g) => a + g.count, 0) > 100)
    return null;
  const expression = groups.map((g) => g.label).join("+");
  return {
    groups,
    bonus,
    expression,
    formula: expression + (bonus > 0 ? "+" : "") + (bonus || ""),
  };
}
export function rolled(formula: unknown, values: unknown) {
  const parsed = dice(formula);
  if (
    !parsed ||
    !Array.isArray(values) ||
    values.length !== parsed.groups.length ||
    !parsed.groups.every(
      (g, i) =>
        Number.isInteger(values[i]) &&
        values[i] >= g.count &&
        values[i] <= g.count * g.sides,
    )
  )
    return null;
  return values.reduce((n, v) => n + v, parsed.bonus) as number;
}
