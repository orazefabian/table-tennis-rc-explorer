const STEPS = [1, 2, 3, 6, 12, 24, 36, 60, 120, 240];

/**
 * Tick positions for a time axis between two timestamps: month starts, or
 * January 1st once a step covers whole years, with at most `maxCount` ticks.
 * Returns [{ value, label }] with labels in the given locale.
 */
export function timeTicks(min, max, maxCount, locale) {
  if (!(max > min) || maxCount < 1) return [];
  let ticks = [];
  for (const step of STEPS) {
    ticks = positions(min, max, step);
    if (ticks.length <= maxCount) break;
  }
  const monthYear = new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit' });
  return ticks.slice(0, maxCount).map(({ date, step }) => ({
    value: date.getTime(),
    label: step >= 12 ? String(date.getFullYear()) : monthYear.format(date),
  }));
}

function positions(min, max, step) {
  const out = [];
  const start = new Date(min);
  // Align to multiples of the step so labels stay put when the range changes.
  let index = start.getFullYear() * 12 + start.getMonth();
  index = Math.ceil(index / step) * step;
  for (;;) {
    const date = new Date(Math.floor(index / 12), index % 12, 1);
    if (date.getTime() > max) return out;
    if (date.getTime() >= min) out.push({ date, step });
    index += step;
  }
}
