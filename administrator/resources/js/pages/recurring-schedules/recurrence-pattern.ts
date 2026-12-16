const weekdays = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
];

export function recurrencePattern(
    frequency: string,
    selectedWeekdays: number[] | null,
    dayOfMonth: number | null,
): string {
    if (frequency === 'daily') return 'Every day';

    if (frequency === 'weekly') {
        const days = (selectedWeekdays ?? [])
            .filter((day) => day >= 1 && day <= 7)
            .sort((a, b) => a - b)
            .map((day) => weekdays[day - 1]);

        if (days.length === 0) return 'Weekly';
        if (days.length === 1) return `Every ${days[0]}`;
        return `Every ${days.slice(0, -1).join(', ')} and ${days.at(-1)}`;
    }

    if (frequency === 'monthly' && dayOfMonth) {
        const suffix =
            dayOfMonth % 100 >= 11 && dayOfMonth % 100 <= 13
                ? 'th'
                : ({ 1: 'st', 2: 'nd', 3: 'rd' }[dayOfMonth % 10] ?? 'th');
        return `Every ${dayOfMonth}${suffix} of the month`;
    }

    return 'Recurring';
}
