import { Head, Link, useForm } from '@inertiajs/react';
import { type FormEvent } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type CommunityOption = { id: number; name: string };
type ScheduleValues = {
    community_id: string;
    title: string;
    description: string;
    schedule_date: string;
    start_time: string;
    timezone: string;
    duration_minutes: string;
    location: string;
    latitude: string;
    longitude: string;
    distance_km: string;
    difficulty: string;
};

export default function ScheduleForm({
    communities = [],
    selectedCommunity = '',
    schedule,
    embedded = false,
    onCancel,
    onCreated,
    onProcessingChange,
}: {
    communities?: CommunityOption[];
    selectedCommunity?: number | string;
    embedded?: boolean;
    onCancel?: () => void;
    onCreated?: () => void;
    onProcessingChange?: (processing: boolean) => void;
    schedule?: Partial<ScheduleValues> & {
        id: number;
        community: CommunityOption;
        recurring_schedule_id: number | null;
        starts_at: string;
    };
}) {
    const editing = Boolean(schedule);
    const form = useForm<ScheduleValues>({
        community_id: String(
            schedule?.community_id ??
                selectedCommunity ??
                communities[0]?.id ??
                '',
        ),
        title: schedule?.title ?? '',
        description: schedule?.description ?? '',
        schedule_date: schedule?.schedule_date ?? '',
        start_time: schedule?.starts_at?.slice(11, 16) ?? '',
        timezone:
            schedule?.timezone ??
            Intl.DateTimeFormat().resolvedOptions().timeZone ??
            'UTC',
        duration_minutes: schedule?.duration_minutes
            ? String(schedule.duration_minutes)
            : '',
        location: schedule?.location ?? '',
        latitude: schedule?.latitude ?? '',
        longitude: schedule?.longitude ?? '',
        distance_km: schedule?.distance_km ?? '',
        difficulty: schedule?.difficulty ?? '',
    });

    function submit(event: FormEvent) {
        event.preventDefault();
        if (schedule) {
            form.put(`/schedules/${schedule.id}`);
        } else {
            form.post('/schedules', {
                onStart: () => onProcessingChange?.(true),
                onFinish: () => onProcessingChange?.(false),
                onSuccess: () => onCreated?.(),
            });
        }
    }

    return (
        <>
            {!embedded && (
                <Head title={editing ? 'Edit schedule' : 'Create schedule'} />
            )}
            <div
                className={
                    embedded
                        ? 'flex min-h-0 flex-1 flex-col'
                        : 'mx-auto max-w-3xl space-y-6 p-4'
                }
            >
                {!embedded && (
                    <div>
                        <h1 className="text-2xl font-semibold">
                            {editing
                                ? 'Edit running schedule'
                                : 'Create running schedule'}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            A one-time running activity. Recurring templates
                            create separate occurrences.
                        </p>
                    </div>
                )}
                <form
                    onSubmit={submit}
                    className={
                        embedded
                            ? 'flex min-h-0 flex-1 flex-col'
                            : 'grid gap-5 rounded-xl border p-5 md:grid-cols-2'
                    }
                >
                    <div
                        className={
                            embedded
                                ? 'grid flex-1 content-start gap-5 overflow-y-auto p-4 sm:grid-cols-2 sm:p-6'
                                : 'contents'
                        }
                    >
                        {!editing && (
                            <div className="grid gap-2 sm:col-span-2">
                                <Label htmlFor="community_id">Community</Label>
                                <select
                                    id="community_id"
                                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                    value={form.data.community_id}
                                    onChange={(event) =>
                                        form.setData(
                                            'community_id',
                                            event.target.value,
                                        )
                                    }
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
                        )}
                        <Field
                            label="Title"
                            name="title"
                            value={form.data.title}
                            error={form.errors.title}
                            onChange={(value) => form.setData('title', value)}
                            required
                        />
                        {schedule?.recurring_schedule_id ? (
                            <div className="grid gap-2">
                                <Label>Occurrence date</Label>
                                <p className="rounded-md border px-3 py-2 text-sm">
                                    {form.data.schedule_date} · fixed to
                                    preserve recurring occurrence identity
                                </p>
                            </div>
                        ) : (
                            <Field
                                label="Date"
                                name="schedule_date"
                                type="date"
                                value={form.data.schedule_date}
                                error={form.errors.schedule_date}
                                onChange={(value) =>
                                    form.setData('schedule_date', value)
                                }
                                required
                            />
                        )}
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
                            <Label htmlFor="difficulty">Difficulty</Label>
                            <select
                                id="difficulty"
                                className="h-10 rounded-md border bg-background px-3 text-sm"
                                value={form.data.difficulty}
                                onChange={(event) =>
                                    form.setData(
                                        'difficulty',
                                        event.target.value,
                                    )
                                }
                            >
                                <option value="">Not specified</option>
                                <option value="beginner">Beginner</option>
                                <option value="intermediate">
                                    Intermediate
                                </option>
                                <option value="advanced">Advanced</option>
                            </select>
                            <InputError message={form.errors.difficulty} />
                        </div>
                        <div className="grid gap-2 sm:col-span-2">
                            <Label htmlFor="description">Description</Label>
                            <textarea
                                id="description"
                                name="description"
                                className="min-h-24 w-full rounded-md border border-input bg-background p-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                value={form.data.description}
                                onChange={(event) =>
                                    form.setData(
                                        'description',
                                        event.target.value,
                                    )
                                }
                            />
                            <InputError message={form.errors.description} />
                        </div>
                    </div>
                    <div
                        className={
                            embedded
                                ? 'flex justify-end gap-2 border-t bg-background px-4 py-3 sm:px-6'
                                : 'flex gap-3 md:col-span-2'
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
                                (!editing && communities.length === 0)
                            }
                        >
                            {form.processing ? 'Saving…' : 'Save Schedule'}
                        </Button>
                        {!embedded && (
                            <Button type="button" variant="outline" asChild>
                                <Link
                                    href={
                                        schedule
                                            ? `/schedules/${schedule.id}`
                                            : '/schedules'
                                    }
                                >
                                    Cancel
                                </Link>
                            </Button>
                        )}
                    </div>
                </form>
            </div>
        </>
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
    disabled = false,
}: {
    label: string;
    name: string;
    value: string;
    error?: string;
    onChange: (value: string) => void;
    type?: string;
    required?: boolean;
    disabled?: boolean;
}) {
    return (
        <div className="grid gap-2">
            <Label htmlFor={name}>{label}</Label>
            <Input
                id={name}
                name={name}
                type={type}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                required={required}
                disabled={disabled}
                step={type === 'number' ? 'any' : undefined}
            />
            <InputError message={error} />
        </div>
    );
}
