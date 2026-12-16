import { Head, useForm } from '@inertiajs/react';
import { type FormEvent, useEffect, useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Community = { id: number; name: string };
type EventRecord = {
    id: number;
    community_id: number;
    title: string;
    description: string | null;
    poster_url: string | null;
    location_name: string;
    location_address: string | null;
    latitude: string | null;
    longitude: string | null;
    starts_at_local: string;
    ends_at_local: string;
    timezone: string;
    registration_starts_at_local: string | null;
    registration_ends_at_local: string | null;
    capacity: number | null;
    status: string;
    community: Community;
};
type Values = {
    community_id: string;
    title: string;
    description: string;
    poster: File | null;
    remove_poster: boolean;
    location_name: string;
    location_address: string;
    latitude: string;
    longitude: string;
    starts_at_local: string;
    ends_at_local: string;
    timezone: string;
    registration_starts_at_local: string;
    registration_ends_at_local: string;
    capacity: string;
};

const inputClassName =
    'border-input focus-visible:border-ring focus-visible:ring-ring/50 h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-[3px]';

export default function EventForm({
    communities = [],
    event,
    embedded = false,
    onCancel,
    onCreated,
    onProcessingChange,
}: {
    communities?: Community[];
    event?: EventRecord;
    embedded?: boolean;
    onCancel?: () => void;
    onCreated?: () => void;
    onProcessingChange?: (processing: boolean) => void;
}) {
    const form = useForm<Values>({
        community_id: String(event?.community_id ?? communities[0]?.id ?? ''),
        title: event?.title ?? '',
        description: event?.description ?? '',
        poster: null,
        remove_poster: false,
        location_name: event?.location_name ?? '',
        location_address: event?.location_address ?? '',
        latitude: event?.latitude ?? '',
        longitude: event?.longitude ?? '',
        starts_at_local: event?.starts_at_local ?? '',
        ends_at_local: event?.ends_at_local ?? '',
        timezone:
            event?.timezone ??
            Intl.DateTimeFormat().resolvedOptions().timeZone ??
            'UTC',
        registration_starts_at_local: event?.registration_starts_at_local ?? '',
        registration_ends_at_local: event?.registration_ends_at_local ?? '',
        capacity: event?.capacity ? String(event.capacity) : '',
    });
    const [preview, setPreview] = useState<string | null>(null);

    useEffect(() => {
        if (!form.data.poster) {
            setPreview(null);
            return;
        }

        const url = URL.createObjectURL(form.data.poster);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [form.data.poster]);

    function submit(e: FormEvent) {
        e.preventDefault();
        onProcessingChange?.(true);
        const options = {
            forceFormData: true,
            onFinish: () => onProcessingChange?.(false),
            onSuccess: () => onCreated?.(),
        };

        if (event) {
            form.transform((data) => ({ ...data, _method: 'put' }));
            form.post(`/events/${event.id}`, options);
        } else {
            form.post('/events', options);
        }
    }

    const posterUrl =
        preview ??
        (form.data.remove_poster ? null : (event?.poster_url ?? null));

    return (
        <>
            {!embedded && (
                <Head title={event ? 'Edit event' : 'Create event'} />
            )}
            <form
                onSubmit={submit}
                className={
                    embedded
                        ? 'flex min-h-0 flex-1 flex-col'
                        : 'mx-auto max-w-4xl space-y-5 p-4 sm:p-6'
                }
            >
                <div
                    className={
                        embedded
                            ? 'min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6'
                            : 'space-y-5'
                    }
                >
                    <section className="space-y-4 rounded-xl border p-4 sm:p-5">
                        <div>
                            <h2 className="font-semibold">Basic information</h2>
                            <p className="text-sm text-muted-foreground">
                                New events are saved as drafts until you publish
                                them.
                            </p>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                            {event ? (
                                <div className="grid gap-2 sm:col-span-2">
                                    <Label>Community</Label>
                                    <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
                                        {event.community.name}
                                    </p>
                                </div>
                            ) : (
                                <div className="grid gap-2 sm:col-span-2">
                                    <Label htmlFor="community_id">
                                        Community
                                    </Label>
                                    <select
                                        id="community_id"
                                        className={inputClassName}
                                        value={form.data.community_id}
                                        onChange={(e) =>
                                            form.setData(
                                                'community_id',
                                                e.target.value,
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
                                label="Event title"
                                name="title"
                                value={form.data.title}
                                error={form.errors.title}
                                required
                                onChange={(value) =>
                                    form.setData('title', value)
                                }
                            />
                            <Field
                                label="Location name"
                                name="location_name"
                                value={form.data.location_name}
                                error={form.errors.location_name}
                                required
                                onChange={(value) =>
                                    form.setData('location_name', value)
                                }
                            />
                            <div className="grid gap-2 sm:col-span-2">
                                <Label htmlFor="description">Description</Label>
                                <textarea
                                    id="description"
                                    className={`${inputClassName} min-h-24 py-2`}
                                    value={form.data.description}
                                    onChange={(e) =>
                                        form.setData(
                                            'description',
                                            e.target.value,
                                        )
                                    }
                                />
                                <InputError message={form.errors.description} />
                            </div>
                        </div>
                    </section>

                    <section className="space-y-4 rounded-xl border p-4 sm:p-5">
                        <div>
                            <h2 className="font-semibold">Poster</h2>
                            <p className="text-sm text-muted-foreground">
                                JPEG, PNG, or WebP; up to 5 MB. Drafts may be
                                saved without one.
                            </p>
                        </div>
                        {posterUrl && (
                            <div className="flex flex-wrap items-start gap-4">
                                <img
                                    src={posterUrl}
                                    alt={`${form.data.title || 'Event'} poster preview`}
                                    className="h-32 w-24 rounded-md border object-cover"
                                />
                                {(!event || event.status === 'draft') && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => {
                                            form.setData((current) => ({
                                                ...current,
                                                poster: null,
                                                remove_poster: true,
                                            }));
                                        }}
                                    >
                                        Remove poster
                                    </Button>
                                )}
                            </div>
                        )}
                        <div className="grid gap-2">
                            <Label htmlFor="poster">
                                {event?.poster_url
                                    ? 'Replace poster'
                                    : 'Upload poster'}
                            </Label>
                            <Input
                                id="poster"
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={(e) =>
                                    form.setData((current) => ({
                                        ...current,
                                        poster: e.target.files?.[0] ?? null,
                                        remove_poster: false,
                                    }))
                                }
                            />
                            <InputError message={form.errors.poster} />
                        </div>
                    </section>

                    <section className="space-y-4 rounded-xl border p-4 sm:p-5">
                        <div>
                            <h2 className="font-semibold">Event schedule</h2>
                            <p className="text-sm text-muted-foreground">
                                Enter local dates and times for the selected
                                IANA timezone.
                            </p>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field
                                label="Start date and time"
                                name="starts_at_local"
                                type="datetime-local"
                                value={form.data.starts_at_local}
                                error={form.errors.starts_at_local}
                                required
                                onChange={(value) =>
                                    form.setData('starts_at_local', value)
                                }
                            />
                            <Field
                                label="End date and time"
                                name="ends_at_local"
                                type="datetime-local"
                                value={form.data.ends_at_local}
                                error={form.errors.ends_at_local}
                                required
                                onChange={(value) =>
                                    form.setData('ends_at_local', value)
                                }
                            />
                            <Field
                                label="Timezone (IANA)"
                                name="timezone"
                                value={form.data.timezone}
                                error={form.errors.timezone}
                                required
                                placeholder="Asia/Jakarta"
                                onChange={(value) =>
                                    form.setData('timezone', value)
                                }
                            />
                        </div>
                    </section>

                    <section className="space-y-4 rounded-xl border p-4 sm:p-5">
                        <h2 className="font-semibold">Location</h2>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field
                                label="Address"
                                name="location_address"
                                value={form.data.location_address}
                                error={form.errors.location_address}
                                onChange={(value) =>
                                    form.setData('location_address', value)
                                }
                            />
                            <Field
                                label="Latitude"
                                name="latitude"
                                value={form.data.latitude}
                                error={form.errors.latitude}
                                inputMode="decimal"
                                onChange={(value) =>
                                    form.setData('latitude', value)
                                }
                            />
                            <Field
                                label="Longitude"
                                name="longitude"
                                value={form.data.longitude}
                                error={form.errors.longitude}
                                inputMode="decimal"
                                onChange={(value) =>
                                    form.setData('longitude', value)
                                }
                            />
                        </div>
                    </section>

                    <section className="space-y-4 rounded-xl border p-4 sm:p-5">
                        <div>
                            <h2 className="font-semibold">
                                Registration information
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                Optional event registration details for future
                                registration workflows.
                            </p>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field
                                label="Registration starts"
                                name="registration_starts_at_local"
                                type="datetime-local"
                                value={form.data.registration_starts_at_local}
                                error={form.errors.registration_starts_at_local}
                                onChange={(value) =>
                                    form.setData(
                                        'registration_starts_at_local',
                                        value,
                                    )
                                }
                            />
                            <Field
                                label="Registration ends"
                                name="registration_ends_at_local"
                                type="datetime-local"
                                value={form.data.registration_ends_at_local}
                                error={form.errors.registration_ends_at_local}
                                onChange={(value) =>
                                    form.setData(
                                        'registration_ends_at_local',
                                        value,
                                    )
                                }
                            />
                            <Field
                                label="Participant capacity"
                                name="capacity"
                                type="number"
                                min="1"
                                value={form.data.capacity}
                                error={form.errors.capacity}
                                onChange={(value) =>
                                    form.setData('capacity', value)
                                }
                            />
                        </div>
                    </section>
                    {(form.errors as Record<string, string | undefined>)
                        .status && (
                        <InputError
                            message={
                                (
                                    form.errors as Record<
                                        string,
                                        string | undefined
                                    >
                                ).status
                            }
                        />
                    )}
                    {(form.errors as Record<string, string | undefined>)
                        .event && (
                        <InputError
                            message={
                                (
                                    form.errors as Record<
                                        string,
                                        string | undefined
                                    >
                                ).event
                            }
                        />
                    )}
                </div>

                <div
                    className={
                        embedded
                            ? 'flex shrink-0 justify-end gap-2 border-t bg-background px-4 py-3 sm:px-6'
                            : 'flex justify-end gap-2'
                    }
                >
                    <Button
                        type="button"
                        variant="outline"
                        disabled={form.processing}
                        onClick={onCancel}
                    >
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        disabled={
                            form.processing ||
                            (!event && communities.length === 0)
                        }
                    >
                        {form.processing
                            ? 'Saving…'
                            : event
                              ? 'Save changes'
                              : 'Save draft'}
                    </Button>
                </div>
            </form>
        </>
    );
}

function Field({
    label,
    name,
    value,
    error,
    onChange,
    required = false,
    type = 'text',
    placeholder,
    min,
    inputMode,
}: {
    label: string;
    name: string;
    value: string;
    error?: string;
    onChange: (value: string) => void;
    required?: boolean;
    type?: string;
    placeholder?: string;
    min?: string;
    inputMode?: 'decimal';
}) {
    return (
        <div className="grid min-w-0 gap-2">
            <Label htmlFor={name}>{label}</Label>
            <Input
                id={name}
                name={name}
                type={type}
                value={value}
                required={required}
                placeholder={placeholder}
                min={min}
                inputMode={inputMode}
                onChange={(e) => onChange(e.target.value)}
            />
            <InputError message={error} />
        </div>
    );
}
