// CLAW runs on Sri Lanka time (UTC+05:30, no daylight saving).
export const COLOMBO_OFFSET_MINUTES = 330;
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pad2 = (n) => String(n).padStart(2, '0');

/** Calendar parts in Sri Lanka time for any date-like value. */
export function colomboParts(input) {
  const shifted = new Date(new Date(input).getTime() + COLOMBO_OFFSET_MINUTES * 60000);
  return {
    year: shifted.getUTCFullYear(),
    monthIndex: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    weekdayIndex: shifted.getUTCDay(),
  };
}

export function dateKey(input) {
  const p = colomboParts(input);
  return `${p.year}-${pad2(p.monthIndex + 1)}-${pad2(p.day)}`;
}

export function timeKey(input) {
  const p = colomboParts(input);
  return `${pad2(p.hour)}:${pad2(p.minute)}`;
}

export function formatColomboTime(input) {
  const p = colomboParts(input);
  const suffix = p.hour >= 12 ? 'PM' : 'AM';
  const hour12 = p.hour % 12 || 12;
  return `${hour12}${p.minute ? `:${pad2(p.minute)}` : ''}${suffix}`;
}

export function formatTimeFromHHMM(hhmm) {
  const [h, m] = String(hhmm || '0:0').split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 || 12}${m ? `:${pad2(m)}` : ''}${suffix}`;
}

/** Human date pieces for the public site. */
export function dateParts(input) {
  const p = colomboParts(input);
  const month = MONTHS[p.monthIndex];
  const day = pad2(p.day);
  return {
    day,
    month,
    year: String(p.year),
    monthShort: month.slice(0, 3),
    weekday: WEEKDAYS[p.weekdayIndex],
    dateKey: `${p.year}-${pad2(p.monthIndex + 1)}-${pad2(p.day)}`,
    shortDate: `${day} ${month.slice(0, 3)} ${p.year}`,
    longDate: `${pad2(p.day)} ${month} ${p.year}`,
  };
}

/**
 * Turn staff inputs (Sri Lanka date, doors HH:mm, end HH:mm) into stored UTC instants.
 * An end time at or before the doors time belongs to the next morning.
 */
export function eventTimesFromLocal(date, doors, end) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) throw new Error('Choose a valid date.');
  if (!/^\d{2}:\d{2}$/.test(doors || '') || !/^\d{2}:\d{2}$/.test(end || '')) {
    throw new Error('Use HH:MM for doors time and end time.');
  }
  const check = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(check.getTime()) || check.toISOString().slice(0, 10) !== date) {
    throw new Error('Choose a valid date.');
  }
  for (const t of [doors, end]) {
    const [h, m] = t.split(':').map(Number);
    if (h > 23 || m > 59) throw new Error('Use HH:MM for doors time and end time.');
  }
  const start = new Date(`${date}T${doors}:00+05:30`);
  let endDate = date;
  if (new Date(`${date}T${end}:00+05:30`).getTime() <= start.getTime()) {
    endDate = new Date(check.getTime() + 86400000).toISOString().slice(0, 10);
  }
  const finish = new Date(`${endDate}T${end}:00+05:30`);
  if (!(finish.getTime() > start.getTime())) throw new Error('The end time must be after the doors time.');
  if (finish.getTime() - start.getTime() > 24 * 3600 * 1000) throw new Error('A night cannot be longer than 24 hours.');
  return { startsAt: start.toISOString(), endsAt: finish.toISOString() };
}

/**
 * Converts a string into a URL-safe slug.
 * Strips diacritics, lowercases, and replaces non-alphanumeric chars with hyphens.
 */
export function slugify(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70);
}
