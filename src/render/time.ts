export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '0s';
  const sec = Math.floor(ms / 1000);
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ${sec % 60}s`;
  const hr = Math.floor(min / 60);
  if (hr < 48) return `${hr}h ${min % 60}m`;
  const day = Math.floor(hr / 24);
  return `${day}d ${hr % 24}h`;
}

export function formatReset(
  resetsAt: number | null | undefined,
  windowMinutes: number | undefined,
  now: number,
  mode: 'relative' | 'absolute' | 'both' | 'elapsed' | 'elapsedAndAbsolute',
  showResetLabel: boolean,
): string {
  if (mode === 'elapsed' && windowMinutes) {
    return `${formatDuration(windowMinutes * 60_000)} window`;
  }
  if (resetsAt && Number.isFinite(resetsAt)) {
    const ms = Math.max(0, resetsAt * (resetsAt < 1e12 ? 1000 : 1) - now);
    const rel = formatDuration(ms);
    const abs = new Date(resetsAt * (resetsAt < 1e12 ? 1000 : 1)).toLocaleTimeString();
    if (mode === 'absolute') return abs;
    if (mode === 'both' || mode === 'elapsedAndAbsolute') {
      return showResetLabel ? `${rel} / ${abs}` : `${rel}/${abs}`;
    }
    return showResetLabel ? `resets in ${rel}` : rel;
  }
  if (windowMinutes) {
    return formatDuration(windowMinutes * 60_000);
  }
  return '';
}
