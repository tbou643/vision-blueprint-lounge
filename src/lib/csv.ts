// Spreadsheet apps run cells that start with these characters as formulas.
const FORMULA_PREFIX = /^[=+\-@\t\r]/;

/**
 * Turns one value into a safe CSV cell: always quoted, embedded quotes doubled,
 * and values that a spreadsheet would run as a formula are prefixed with an
 * apostrophe so they open as plain text.
 */
export function csvCell(value: unknown): string {
  if (value == null) return '""';
  let s = typeof value === "object" ? JSON.stringify(value) : String(value);
  if (FORMULA_PREFIX.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function toCsv(headers: string[], rows: Record<string, unknown>[]): string {
  return [headers.map(csvCell).join(","), ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(","))].join("\n");
}
