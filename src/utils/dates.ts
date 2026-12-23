export interface QuickDatePreset {
  label: string;
  iso: string;
}

function toLocalIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayIso(): string {
  return toLocalIso(new Date());
}

export function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return getTodayIso();
  d.setDate(d.getDate() + days);
  return toLocalIso(d);
}

export function getQuickDatePresets(): QuickDatePreset[] {
  const today = new Date();
  const todayIso = toLocalIso(today);
  const tomorrowIso = addDaysIso(todayIso, 1);

  // Upcoming Saturday (or next Saturday if already Saturday)
  const day = today.getDay();
  const daysUntilSat = day === 6 ? 7 : (6 - day + 7) % 7;
  const weekendIso = addDaysIso(todayIso, daysUntilSat);
  const nextWeekIso = addDaysIso(todayIso, 7);

  return [
    { label: 'Today', iso: todayIso },
    { label: 'Tomorrow', iso: tomorrowIso },
    { label: 'Weekend', iso: weekendIso },
    { label: 'Next Week', iso: nextWeekIso },
  ];
}

export function formatReadableDate(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
