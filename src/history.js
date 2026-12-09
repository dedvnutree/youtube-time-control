const MINUTE = 60_000;
const MAX_WINDOW_MINUTES = 30 * 24 * 60;
const MAX_SAMPLE_MS = 5_000;
const RELEASE_MARGIN_MS = 5_000;
const DAY = 24 * 60 * MINUTE;

function startOfDay(time) {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date;
}

function dayKey(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function addToDayTotals(totals, start, end) {
  while (start < end) {
    const day = startOfDay(start);
    const key = dayKey(day);
    day.setDate(day.getDate() + 1);
    const stop = Math.min(end, day.getTime());
    totals[key] = (totals[key] || 0) + stop - start;
    start = stop;
  }
}

// Store the union of playback intervals and credit only the newly covered time.
function recordPlayback(history, start, end) {
  const { intervals, totals } = history;
  let first = intervals.length;
  while (first > 0 && intervals[first - 1].end >= start) {
    first--;
  }

  let afterLast = first;
  let uncovered = start;
  let added = 0;
  let mergedStart = start;
  let mergedEnd = end;
  while (afterLast < intervals.length && intervals[afterLast].start <= end) {
    const existing = intervals[afterLast++];
    const gapEnd = Math.min(end, existing.start);
    if (gapEnd > uncovered) {
      addToDayTotals(totals, uncovered, gapEnd);
      added += gapEnd - uncovered;
    }
    uncovered = Math.max(uncovered, existing.end);
    mergedStart = Math.min(mergedStart, existing.start);
    mergedEnd = Math.max(mergedEnd, existing.end);
  }

  if (end > uncovered) {
    addToDayTotals(totals, uncovered, end);
    added += end - uncovered;
  }
  if (added > 0) {
    intervals.splice(first, afterLast - first, { start: mergedStart, end: mergedEnd });
  }
  return added > 0;
}

function pruneHistory(history, now) {
  const cutoff = now - MAX_WINDOW_MINUTES * MINUTE;
  const first = history.intervals.findIndex(({ end }) => end > cutoff);
  const expiredCount = first === -1 ? history.intervals.length : first;
  if (expiredCount > 0) history.intervals.splice(0, expiredCount);

  let changed = expiredCount > 0;
  const oldestDay = dayKey(startOfDay(now - 370 * DAY));
  for (const key of Object.keys(history.totals)) {
    if (key < oldestDay) {
      delete history.totals[key];
      changed = true;
    }
  }
  return changed;
}

function calendarStats(totals, now) {
  const day = startOfDay(now);
  const week = new Date(day);
  week.setDate(day.getDate() - (day.getDay() + 6) % 7);
  const starts = {
    day: dayKey(day),
    week: dayKey(week),
    month: dayKey(new Date(day.getFullYear(), day.getMonth(), 1)),
    year: dayKey(new Date(day.getFullYear(), 0, 1))
  };
  const result = { day: 0, week: 0, month: 0, year: 0 };
  for (const [date, duration] of Object.entries(totals)) {
    if (date > starts.day) continue;
    for (const period of Object.keys(starts)) {
      if (date >= starts[period]) result[period] += duration;
    }
  }
  return result;
}

function quotaStatus(history, settings, now) {
  const windowMs = settings.trackingWindowMinutes * MINUTE;
  const cutoff = now - windowMs;
  const limitMs = settings.limitMinutes * MINUTE;
  let watchTimeMs = 0;
  for (const { start, end } of history.intervals) {
    watchTimeMs += Math.max(0, Math.min(end, now) - Math.max(start, cutoff));
  }

  const releaseAtMs = limitMs - RELEASE_MARGIN_MS;
  const threshold = history.blocked ? releaseAtMs + 1 : limitMs;
  const isBlocked = settings.blockEnabled && watchTimeMs >= threshold;
  let unlockMs = 0;
  if (isBlocked) {
    let timeToRelease = watchTimeMs - releaseAtMs;
    for (const { start, end } of history.intervals) {
      const first = Math.max(start, cutoff);
      const duration = Math.max(0, Math.min(end, now) - first);
      if (duration >= timeToRelease) {
        unlockMs = first + timeToRelease + windowMs - now;
        break;
      }
      timeToRelease -= duration;
    }
  }
  return { watchTimeMs, limitMs, isBlocked, unlockMs };
}
