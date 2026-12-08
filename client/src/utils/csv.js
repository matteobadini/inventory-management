// CSV building and browser download helpers.

// Cells starting with these characters are interpreted as formulas by Excel /
// Sheets (CSV injection). Prefixing a single quote makes them plain text.
const FORMULA_PREFIX = /^[=+\-@\t\r]/;

function escapeCell(value) {
  if (value === null || value === undefined) return "";
  // Numbers are written raw so spreadsheets keep them numeric (and a negative
  // number is not mistaken for a formula).
  if (typeof value === "number")
    return Number.isFinite(value) ? String(value) : "";
  let text = String(value);
  if (FORMULA_PREFIX.test(text)) text = `'${text}`;
  // RFC 4180: quote fields containing delimiter, quote or newline; double quotes.
  if (/[",\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

/**
 * Build CSV text from a header row and data rows.
 * @param {string[]} headers
 * @param {Array<Array<string|number|null|undefined>>} rows
 * @returns {string} CSV with CRLF line endings
 */
export function toCsv(headers, rows) {
  return [headers, ...rows]
    .map((row) => row.map(escapeCell).join(","))
    .join("\r\n");
}

/**
 * Trigger a browser download of CSV text.
 * A UTF-8 BOM is prepended so Excel opens non-ASCII text (e.g. Japanese) correctly.
 * @param {string} csv
 * @param {string} filename
 */
export function downloadCsv(csv, filename) {
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
