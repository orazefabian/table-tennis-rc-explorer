import { parseDate } from './utils.js';

const LOCALES = { de: 'de-DE', en: 'en-GB' };
const formatters = new Map();

/** The Intl locale for a UI language. */
export function localeFor(lang) {
  return LOCALES[lang] || LOCALES.en;
}

/**
 * A date in the UI language: "20.12.2026" or "20 Dec 2026". English spells the
 * month out because 05/06 means different days to different readers.
 * Unparseable values are returned as they came from Ratings Central.
 */
export function formatDate(value, lang = 'en') {
  const date = value instanceof Date ? value : parseDate(value);
  if (!date) return String(value ?? '');
  const locale = localeFor(lang);
  let formatter = formatters.get(locale);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: lang === 'de' ? '2-digit' : 'short',
      year: 'numeric',
    });
    formatters.set(locale, formatter);
  }
  return formatter.format(date);
}
