import { Head, Link, useForm } from '@inertiajs/react';
import { type FormEvent, type ReactNode } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type CommunityOption = { id: number; name: string };
type Template = {
    id: number;
    community_id: number;
    title: string;
    description: string | null;
    start_time: string;
    duration_minutes: number | null;
    location: string | null;
    latitude: string | null;
    longitude: string | null;
    distance_km: string | null;
    difficulty: string | null;
    frequency: 'daily' | 'weekly' | 'monthly';
    weekdays: number[] | null;
    day_of_month: number | null;
    starts_on: string;
    ends_on: string | null;
    timezone: string;
    is_active: boolean;
    community: CommunityOption;
};
type Values = {
    community_id: string;
    title: string;
    description: string;
    start_time: string;
    duration_minutes: string;
    location: string;
    latitude: string;
    longitude: string;
    distance_km: string;
    difficulty: string;
    frequency: 'daily' | 'weekly' | 'monthly';
    weekdays: number[];
    day_of_month: string;
    starts_on: string;
    ends_on: string;
    timezone: string;
    is_active: boolean;
};

const weekdayNames = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
];
const selectClassName =
    'border-input focus-visible:border-ring focus-visible:ring-ring/50 h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-[3px]';

export default function RecurringScheduleForm({
    communities = [],
    selectedCommunity = '',
    template,
    embedded = false,
    onCancel,
    onCreated,
    onProcessingChange,
}: {
    communities?: CommunityOption[];
    selectedCommunity?: string | number;
    template?: Template;
    embedded?: boolean;
    onCancel?: () => void;
    onCreated?: () => void;
    onProcessingChange?: (processing: boolean) => void;
}) {
    const form = useForm<Values>({
        community_id: String(
            template?.community_id ??
                selectedCommunity ??
                communities[0]?.id ??
                '',
        ),
        title: template?.title ?? '',
        description: template?.description ?? '',
        start_time: template?.start_time?.slice(0, 5) ?? '',
        duration_minutes: template?.duration_minutes
            ? String(template.duration_minutes)
            : '',
        location: template?.location ?? '',
        latitude: template?.latitude ?? '',
        longitude: template?.longitude ?? '',
        distance_km: template?.distance_km ?? '',
        difficulty: template?.difficulty ?? '',
        frequency: template?.frequency ?? 'weekly',
        weekdays: template?.weekdays ?? [6],
        day_of_month: template?.day_of_month
            ? String(template.day_of_month)
            : '1',
        starts_on: template?.starts_on ?? new Date().toISOString().slice(0, 10),
        ends_on: template?.ends_on ?? '',
        timezone:
            template?.timezone ??
            Intl.DateTimeFormat().resolvedOptions().timeZone ??
            'UTC',
        is_active: template?.is_active ?? true,
    });

    function submit(event: FormEvent) {
        event.preventDefault();

        if (
            template?.is_active &&
            !form.data.is_active &&
            !window.confirm(
                'Deactivate this template? Existing occurrences will remain, and no future occurrences will be generated.',
            )
        ) {
            return;
        }

        const options = {
            onStart: () => onProcessingChange?.(true),
            onFinish: () => onProcessingChange?.(false),
            onSuccess: () => onCreated?.(),
        };

        if (template) form.put(`/recurring-schedules/${template.id}`, options);
        else form.post('/recurring-schedules', options);
    }

    return (
        <>
            {!embedded && (
                <Head
                    title={
                        template
                            ? 'Edit recurring schedule'
                            : 'Create recurring schedule'
                    }
                />
            )}
            <main
                className={
                    embedded
                        ? 'flex min-h-0 flex-1 flex-col'
                        : 'mx-auto max-w-3xl space-y-6 p-4'
                }
            >
                {!embedded && (
                    <header>
                        <h1 className="text-2xl font-semibold">
                            {template
                                ? 'Edit recurring template'
                                : 'Create recurring template'}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            This template generates separate running schedule
                            occurrences for matching dates.
                        </p>
                    </header>
                )}
                <form
                    onSubmit={submit}
                    className={
                        embedded
                            ? 'flex min-h-0 flex-1 flex-col'
                            : 'space-y-5 rounded-xl border p-5'
                    }
                >
                    <div
                        className={
                            embedded
                                ? 'flex-1 space-y-6 overflow-y-auto p-4 sm:p-6'
                                : 'space-y-6'
                        }
                    >
                        <FormSection title="Basic information">
                            <div className="grid gap-5 sm:grid-cols-2">
                                {!template ? (
                                    <div className="grid gap-2 sm:col-span-2">
                                        <Label htmlFor="community_id">
                                            Community
                                        </Label>
                                        <select
                                            id="community_id"
                                            className={selectClassName}
                                            value={form.data.community_id}
                                            onChange={(event) =>
                                                form.setData(
                                                    'community_id',
                                                    event.target.value,
                                                )
                                            }
                                            required
                                        >
                                            {communities.map((community) => (
                                                <option
                                                    key={community.id}
                                                    value={community.id}
                                                >
                                                    {community.name}
                                                </option>
                                            ))}
                                        </select>
                                        <InputError
                                            message={form.errors.community_id}
                                        />
                                    </div>
                                ) : (
                                    <ReadOnlyField
                                        label="Community"
                                        value={template.community.name}
                                        className="sm:col-span-2"
                                    />
                                )}
                                <Field
                                    label="Template title"
                                    name="title"
                                    value={form.data.title}
                                    error={form.errors.title}
                                    onChange={(value) =>
                                        form.setData('title', value)
                                    }
                                    required
                                    className="sm:col-span-2"
                                />
                                <div className="grid gap-2 sm:col-span-2">
                                    <Label htmlFor="description">
                                        Description
                                    </Label>
                                    <textarea
                                        id="description"
                                        name="description"
                                        className="min-h-20 w-full rounded-md border border-input bg-background p-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                        value={form.data.description}
                                        onChange={(event) =>
                                            form.setData(
                                                'description',
                                                event.target.value,
                                            )
                                        }
                                    />
                                    <InputError
                                        message={form.errors.description}
                                    />
                                </div>
                            </div>
                        </FormSection>

                        <FormSection title="Schedule configuration">
                            <div className="grid gap-5 sm:grid-cols-2">
                                <Field
                                    label="Start time"
                                    name="start_time"
                                    type="time"
                                    value={form.data.start_time}
                                    error={form.errors.start_time}
                                    onChange={(value) =>
                                        form.setData('start_time', value)
                                    }
                                    required
                                />
                                <Field
                                    label="Timezone (IANA)"
                                    name="timezone"
                                    value={form.data.timezone}
                                    error={form.errors.timezone}
                                    onChange={(value) =>
                                        form.setData('timezone', value)
                                    }
                                    required
                                />
                                <Field
                                    label="Duration (minutes)"
                                    name="duration_minutes"
                                    type="number"
                                    value={form.data.duration_minutes}
                                    error={form.errors.duration_minutes}
                                    onChange={(value) =>
                                        form.setData('duration_minutes', value)
                                    }
                                />
                                <Field
                                    label="Meeting point"
                                    name="location"
                                    value={form.data.location}
                                    error={form.errors.location}
                                    onChange={(value) =>
                                        form.setData('location', value)
                                    }
                                />
                                <Field
                                    label="Latitude"
                                    name="latitude"
                                    type="number"
                                    value={form.data.latitude}
                                    error={form.errors.latitude}
                                    onChange={(value) =>
                                        form.setData('latitude', value)
                                    }
                                />
                                <Field
                                    label="Longitude"
                                    name="longitude"
                                    type="number"
                                    value={form.data.longitude}
                                    error={form.errors.longitude}
                                    onChange={(value) =>
                                        form.setData('longitude', value)
                                    }
                                />
                                <Field
                                    label="Distance target (km)"
                                    name="distance_km"
                                    type="number"
                                    value={form.data.distance_km}
                                    error={form.errors.distance_km}
                                    onChange={(value) =>
                                        form.setData('distance_km', value)
                                    }
                                />
                                <div className="grid gap-2">
                                    <Label htmlFor="difficulty">
                                        Difficulty
                                    </Label>
                                    <select
                                        id="difficulty"
                                        className={selectClassName}
                                        value={form.data.difficulty}
                                        onChange={(event) =>
                                            form.setData(
                                                'difficulty',
                                                event.target.value,
                                            )
                                        }
                                    >
                                        <option value="">Not specified</option>
                                        <option value="beginner">
                                            Beginner
                                        </option>
                                        <option value="intermediate">
                                            Intermediate
                                        </option>
                                        <option value="advanced">
                                            Advanced
                                        </option>
                                    </select>
                                    <InputError
                                        message={form.errors.difficulty}
                                    />
                                </div>
                            </div>
                        </FormSection>

                        <FormSection title="Recurrence configuration">
                            <fieldset className="grid gap-3">
                                <legend className="text-sm font-medium">
                                    Repeat
                                </legend>
                                <div className="grid gap-2 sm:grid-cols-3">
                                    {[
                                        ['daily', 'Daily', 'Every day'],
                                        ['weekly', 'Weekly', 'Choose weekdays'],
                                        ['monthly', 'Monthly', 'Choose a date'],
                                    ].map(([value, label, description]) => (
                                        <label
                                            key={value}
                                            className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${form.data.frequency === value ? 'border-primary bg-primary/5' : 'border-input hover:bg-muted/50'}`}
                                        >
                                            <input
                                                type="radio"
                                                name="frequency"
                                                value={value}
                                                checked={
                                                    form.data.frequency ===
                                                    value
                                                }
                                                className="mt-0.5 accent-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                                onChange={() =>
                                                    form.setData(
                                                        'frequency',
                                                        value as Values['frequency'],
                                                    )
                                                }
                                            />
                                            <span className="grid gap-1">
                                                <span className="text-sm font-medium">
                                                    {label}
                                                </span>
                                                <span className="text-xs text-muted-foreground">
                                                    {description}
                                                </span>
                                            </span>
                                        </label>
                                    ))}
                                </div>
                                <InputError message={form.errors.frequency} />
                            </fieldset>

                            {form.data.frequency === 'weekly' && (
                                <fieldset className="mt-5 grid gap-3">
                                    <legend className="text-sm font-medium">
                                        Repeat on
                                    </legend>
                                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                                        {weekdayNames.map((name, index) => {
                                            const selected =
                                                form.data.weekdays.includes(
                                                    index + 1,
                                                );
                                            return (
                                                <label
                                                    key={name}
                                                    className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-md border px-2.5 py-2 text-sm transition-colors ${selected ? 'border-primary bg-primary/5' : 'border-input hover:bg-muted/50'}`}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={selected}
                                                        className="size-4 shrink-0 accent-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                                        onChange={(event) =>
                                                            form.setData(
                                                                'weekdays',
                                                                event.target
                                                                    .checked
                                                                    ? [
                                                                          ...form
                                                                              .data
                                                                              .weekdays,
                                                                          index +
                                                                              1,
                                                                      ].sort(
                                                                          (
                                                                              a,
                                                                              b,
                                                                          ) =>
                                                                              a -
                                                                              b,
                                                                      )
                                                                    : form.data.weekdays.filter(
                                                                          (
                                                                              day,
                                                                          ) =>
                                                                              day !==
                                                                              index +
                                                                                  1,
                                                                      ),
                                                            )
                                                        }
                                                    />
                                                    {name}
                                                </label>
                                            );
                                        })}
                                    </div>
                                    <InputError
                                        message={form.errors.weekdays}
                                    />
                                </fieldset>
                            )}

                            {form.data.frequency === 'monthly' && (
                                <div className="mt-5 grid gap-3 sm:max-w-xs">
                                    <div className="grid gap-2">
                                        <Label htmlFor="day_of_month">
                                            Day of month
                                        </Label>
                                        <select
                                            id="day_of_month"
                                            className={selectClassName}
                                            value={form.data.day_of_month}
                                            onChange={(event) =>
                                                form.setData(
                                                    'day_of_month',
                                                    event.target.value,
                                                )
                                            }
                                        >
                                            {Array.from(
                                                { length: 31 },
                                                (_, index) => index + 1,
                                            ).map((day) => (
                                                <option key={day} value={day}>
                                                    {day}
                                                </option>
                                            ))}
                                        </select>
                                        <InputError
                                            message={form.errors.day_of_month}
                                        />
                                    </div>
                                    <p className="rounded-md bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
                                        Months without this date skip the
                                        occurrence; it will not move to another
                                        day.
                                    </p>
                                </div>
                            )}
                        </FormSection>

                        <FormSection title="Recurrence period">
                            <div className="grid gap-5 sm:grid-cols-2">
                                <Field
                                    label="Starts on"
                                    name="starts_on"
                                    type="date"
                                    value={form.data.starts_on}
                                    error={form.errors.starts_on}
                                    onChange={(value) =>
                                        form.setData('starts_on', value)
                                    }
                                    required
                                />
                                <Field
                                    label="Ends on (optional)"
                                    name="ends_on"
                                    type="date"
                                    value={form.data.ends_on}
                                    error={form.errors.ends_on}
                                    onChange={(value) =>
                                        form.setData('ends_on', value)
                                    }
                                />
                                {template && (
                                    <label className="flex items-center gap-3 rounded-md border border-input p-3 text-sm sm:col-span-2">
                                        <input
                                            type="checkbox"
                                            checked={form.data.is_active}
                                            className="size-4 accent-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                            onChange={(event) =>
                                                form.setData(
                                                    'is_active',
                                                    event.target.checked,
                                                )
                                            }
                                        />
                                        <span>
                                            <span className="block font-medium">
                                                Active
                                            </span>
                                            <span className="text-muted-foreground">
                                                Continue generating future
                                                occurrences.
                                            </span>
                                        </span>
                                    </label>
                                )}
                            </div>
                        </FormSection>
                    </div>

                    <div
                        className={
                            embedded
                                ? 'flex justify-end gap-2 border-t bg-background px-4 py-3 sm:px-6'
                                : 'flex flex-row-reverse gap-3 border-t pt-4 sm:flex-row sm:justify-end'
                        }
                    >
                        {embedded && (
                            <Button
                                type="button"
                                variant="outline"
                                disabled={form.processing}
                                onClick={onCancel}
                            >
                                Cancel
                            </Button>
                        )}
                        <Button
                            type="submit"
                            disabled={
                                form.processing ||
                                (!template && communities.length === 0)
                            }
                        >
                            {form.processing
                                ? 'Saving…'
                                : template
                                  ? 'Save changes'
                                  : 'Save recurring schedule'}
                        </Button>
                        {!embedded && (
                            <Button type="button" variant="outline" asChild>
                                <Link
                                    href={
                                        template
                                            ? `/recurring-schedules/${template.id}`
                                            : '/recurring-schedules'
                                    }
                                >
                                    Cancel
                                </Link>
                            </Button>
                        )}
                    </div>
                </form>
            </main>
        </>
    );
}

function FormSection({
    title,
    children,
}: {
    title: string;
    children: ReactNode;
}) {
    return (
        <section className="space-y-3">
            <h2 className="text-base font-semibold">{title}</h2>
            {children}
        </section>
    );
}

function ReadOnlyField({
    label,
    value,
    className = '',
}: {
    label: string;
    value: string;
    className?: string;
}) {
    return (
        <div className={`grid gap-2 ${className}`}>
            <p className="text-sm font-medium">{label}</p>
            <p className="flex h-10 items-center rounded-md border border-input bg-muted/40 px-3 text-sm">
                {value}
            </p>
        </div>
    );
}

function Field({
    label,
    name,
    value,
    error,
    onChange,
    type = 'text',
    required = false,
    className = '',
}: {
    label: string;
    name: string;
    value: string;
    error?: string;
    onChange: (value: string) => void;
    type?: string;
    required?: boolean;
    className?: string;
}) {
    return (
        <div className={`grid min-w-0 gap-2 ${className}`}>
            <Label htmlFor={name}>{label}</Label>
            <Input
                id={name}
                name={name}
                type={type}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                required={required}
                step={type === 'number' ? 'any' : undefined}
            />
            <InputError message={error} />
        </div>
    );
}
