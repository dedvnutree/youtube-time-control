function formatPlaybackTime(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const tail = String(seconds % 60).padStart(2, '0');
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, '0')}m ${tail}s`;
  return `${minutes}m ${tail}s`;
}

function formatMinutes(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours && minutes) return `${hours} hr ${minutes} min`;
  if (hours) return `${hours} hr`;
  return `${minutes} min`;
}

function formatCountdown(ms) {
  if (ms <= 0) return 'Soon';
  const seconds = Math.ceil(ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const tail = seconds % 60;
  if (hours > 0) return `~${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${tail}s`;
  return `${tail}s`;
}

function formatTrackingWindow(totalMinutes = 1_440) {
  if (totalMinutes > 1_440 && totalMinutes % 1_440 === 0) {
    const days = totalMinutes / 1_440;
    return { full: `${days} days`, short: `${days}d` };
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (!hours) {
    return { full: `${minutes} minute${minutes === 1 ? '' : 's'}`, short: `${minutes}m` };
  }
  if (!minutes) {
    return { full: `${hours} hour${hours === 1 ? '' : 's'}`, short: `${hours}h` };
  }
  return { full: `${hours}h ${minutes}m`, short: `${hours}h${minutes}m` };
}
