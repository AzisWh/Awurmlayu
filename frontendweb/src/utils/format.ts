const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function formatRoleLabel(role: string | null | undefined): string {
  if (!role) return 'Unassigned';
  const normalized = role.toLowerCase();
  if (normalized === 'super_admin') return 'Super Admin';
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

export function formatEnumLabel(value: string | null | undefined, fallback = 'Not specified'): string {
  if (!value) return fallback;
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

export function getInitials(name: string | null | undefined): string {
  if (!name) return 'AW';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AW';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatDate(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Not specified';
  const date = isoDate.length === 10 ? new Date(`${isoDate}T12:00:00Z`) : new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeZone: isoDate.length === 10 ? 'UTC' : undefined,
  }).format(date);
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

export function formatRecurrencePattern(
  frequency: string,
  weekdays: number[] | null,
  dayOfMonth: number | null,
): string {
  if (frequency === 'daily') return 'Every day';
  if (frequency === 'monthly') return dayOfMonth ? `Day ${dayOfMonth} of every month` : 'Monthly';
  if (frequency === 'weekly') {
    if (!weekdays || weekdays.length === 0) return 'Weekly';
    const labels = weekdays
      .filter((d) => d >= 1 && d <= 7)
      .map((d) => WEEKDAY_NAMES[d - 1]);
    return `Every ${labels.join(', ')}`;
  }
  return formatEnumLabel(frequency);
}

export function browserTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDuration(totalSeconds: number | null | undefined): string {
  if (totalSeconds === null || totalSeconds === undefined || totalSeconds < 0) {
    return 'N/A';
  }
  const rounded = Math.round(totalSeconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;
  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
  }
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

export function formatPace(secPerKm: number | null | undefined): string {
  if (secPerKm === null || secPerKm === undefined || secPerKm <= 0) {
    return 'N/A';
  }
  const rounded = Math.round(secPerKm);
  const minutes = Math.floor(rounded / 60);
  const seconds = rounded % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')} /km`;
}
