const WEEKDAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function formatStopwatch(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatDurationLabel(totalSeconds: number | null | undefined): string {
  if (totalSeconds === null || totalSeconds === undefined || totalSeconds < 0) {
    return 'N/A';
  }
  const rounded = Math.round(totalSeconds);
  const h = Math.floor(rounded / 3600);
  const m = Math.floor((rounded % 3600) / 60);
  const s = rounded % 60;
  if (h > 0) {
    return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
  }
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export function formatPace(secPerKm: number | null | undefined): string {
  if (secPerKm === null || secPerKm === undefined || !Number.isFinite(secPerKm) || secPerKm <= 0) {
    return '--:-- /km';
  }
  const rounded = Math.round(secPerKm);
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  return `${m}:${String(s).padStart(2, '0')} /km`;
}

export function formatDistanceKm(meters: number): string {
  return `${(Math.max(0, meters) / 1000).toFixed(2)} km`;
}

export function formatDateTime(iso: string | null | undefined, timezone?: string): string {
  if (!iso) return 'Not specified';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timezone || undefined,
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  }
}

export function formatRoleLabel(role: string | null | undefined): string {
  if (!role) return 'Member';
  const lower = role.toLowerCase();
  if (lower === 'super_admin') return 'Super Admin';
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export function formatEnumLabel(value: string | null | undefined, fallback = 'N/A'): string {
  if (!value) return fallback;
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

export function formatRecurrence(
  frequency: string,
  weekdays: number[] | null,
  dayOfMonth: number | null,
): string {
  if (frequency === 'daily') return 'Every day';
  if (frequency === 'monthly') return dayOfMonth ? `Day ${dayOfMonth} monthly` : 'Monthly';
  if (frequency === 'weekly') {
    if (!weekdays || weekdays.length === 0) return 'Weekly';
    const labels = weekdays
      .filter((d) => d >= 1 && d <= 7)
      .map((d) => WEEKDAY_NAMES[d - 1]);
    return `Every ${labels.join(', ')}`;
  }
  return formatEnumLabel(frequency);
}

export function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function defaultRunTitle(): string {
  const hour = new Date().getHours();
  if (hour < 11) return 'Morning Run';
  if (hour < 15) return 'Midday Run';
  if (hour < 19) return 'Afternoon Run';
  return 'Evening Run';
}

export function deviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}
