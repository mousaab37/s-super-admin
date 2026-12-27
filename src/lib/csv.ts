export function toCsv(headers: string[], rows: (string | number)[][]): string {
  const cell = (value: string | number) => {
    let text = String(value);
    // Excel runs these as formulas; phone numbers and real numbers are safe.
    if (typeof value === "string" && /^[=+\-@\t\r]/.test(text) && !/^\+?\d+$/.test(text)) {
      text = `'${text}`;
    }
    return `"${text.replace(/"/g, '""')}"`;
  };
  // BOM so Excel reads the Arabic as UTF-8.
  return "\uFEFF" + [headers, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}
