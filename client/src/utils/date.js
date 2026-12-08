import { useI18n } from "../composables/useI18n";

// useI18n() is called once at module scope (it only returns refs/helpers over a
// module-level singleton), so formatting a table row never re-creates it.
const { currentLocale } = useI18n();

const INTL_LOCALES = { en: "en-US", ja: "ja-JP" };

/**
 * Format a date for display in the current app locale.
 * @param {string|number|Date} value
 * @param {object} [options]
 * @param {"short"|"long"|"numeric"} [options.style="short"] month style:
 *   "short" = "Jan", "long" = "January", "numeric" = 2-digit month/day/year (01/05/26)
 * @param {boolean} [options.year=true] include the year
 * @param {string} [options.locale] override the app locale ("en" | "ja")
 * @returns {string} formatted date, or "-" when empty/invalid
 */
export function formatDate(
  value,
  { style = "short", year = true, locale } = {},
) {
  // One placeholder for empty and unparseable values ("-" is the neutral choice
  // for table cells; "N/A" and "Invalid Date" were inconsistent across sites).
  if (!value) return "-";
  const date = value instanceof Date ? value : new Date(value);
  if (isNaN(date.getTime())) return "-";

  const appLocale = locale || currentLocale.value;
  const intlLocale = INTL_LOCALES[appLocale] || appLocale;

  const options =
    style === "numeric"
      ? { month: "2-digit", day: "2-digit" }
      : { month: style, day: "numeric" };
  if (year) options.year = style === "numeric" ? "2-digit" : "numeric";

  return date.toLocaleDateString(intlLocale, options);
}
