import { Head, Link, router, usePage } from '@inertiajs/react';
import { type ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import InputError from '@/components/input-error';

type EventRecord = {
    id: number;
    title: string;
    slug: string;
    description: string | null;
    poster_url: string | null;
    location_name: string;
    location_address: string | null;
    latitude: string | null;
    longitude: string | null;
    starts_at: string;
    ends_at: string;
    timezone: string;
    registration_starts_at: string | null;
    registration_ends_at: string | null;
    capacity: number | null;
    status: 'draft' | 'published' | 'cancelled' | 'completed';
    published_at: string | null;
    created_at: string | null;
    creator: { id: number; name: string } | null;
    community: { id: number; name: string };
    can_edit: boolean;
    can_publish: boolean;
    can_cancel: boolean;
    can_complete: boolean;
    can_delete: boolean;
};

export default function EventShow({ event }: { event: EventRecord }) {
    const errors =
        (usePage().props as { errors?: Record<string, string> }).errors ?? {};
    const action = (path: string, message: string) => {
        if (window.confirm(message))
            router.patch(`/events/${event.id}/${path}`);
    };

    return (
        <>
            <Head title={event.title} />
            <main className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
                <Link
                    href="/events"
                    className="inline-flex text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                    Events
                </Link>
                <header className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-end sm:justify-between">
                    <div className="min-w-0 space-y-2">
                        <p className="text-sm text-muted-foreground">
                            {event.community.name}
                        </p>
                        <h1 className="text-2xl font-semibold tracking-tight break-words sm:text-3xl">
                            {event.title}
                        </h1>
                        <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge status={event.status} />
                            <span className="text-sm text-muted-foreground">
                                /{event.slug}
                            </span>
                        </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                        {event.can_edit && (
                            <Button variant="outline" asChild>
                                <Link href={`/events/${event.id}/edit`}>
                                    Edit
                                </Link>
                            </Button>
                        )}
                        {event.status === 'draft' && event.can_publish && (
                            <Button
                                onClick={() =>
                                    action(
                                        'publish',
                                        'Publish this event? It will become visible to future event consumers.',
                                    )
                                }
                            >
                                Publish
                            </Button>
                        )}
                        {event.can_cancel && (
                            <Button
                                variant="outline"
                                onClick={() =>
                                    action(
                                        'cancel',
                                        'Cancel this event? Its poster and details will be retained.',
                                    )
                                }
                            >
                                Cancel event
                            </Button>
                        )}
                        {event.can_complete && (
                            <Button
                                variant="outline"
                                onClick={() =>
                                    action(
                                        'complete',
                                        'Mark this event as completed?',
                                    )
                                }
                            >
                                Mark completed
                            </Button>
                        )}
                        {event.can_delete && (
                            <Button
                                variant="destructive"
                                onClick={() => {
                                    if (
                                        window.confirm(
                                            'Permanently delete this draft event and its poster?',
                                        )
                                    )
                                        router.delete(`/events/${event.id}`);
                                }}
                            >
                                Delete draft
                            </Button>
                        )}
                    </div>
                </header>

                {(errors.poster || errors.status || errors.event) && (
                    <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3">
                        <InputError
                            message={
                                errors.poster ?? errors.status ?? errors.event
                            }
                        />
                    </div>
                )}

                <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
                    <div className="space-y-5">
                        <DetailSection title="Event schedule">
                            <div className="grid gap-5 sm:grid-cols-2">
                                <InfoItem
                                    label="Starts"
                                    value={formatDateTime(
                                        event.starts_at,
                                        event.timezone,
                                    )}
                                    prominent
                                />
                                <InfoItem
                                    label="Ends"
                                    value={formatDateTime(
                                        event.ends_at,
                                        event.timezone,
                                    )}
                                    prominent
                                />
                                <InfoItem
                                    label="Timezone"
                                    value={event.timezone}
                                />
                            </div>
                        </DetailSection>
                        <div className="grid gap-5 sm:grid-cols-2">
                            <DetailSection title="Location">
                                <InfoItem
                                    label="Venue"
                                    value={event.location_name}
                                />
                                <InfoItem
                                    label="Address"
                                    value={
                                        event.location_address ||
                                        'Not specified'
                                    }
                                    valueClassName="whitespace-pre-wrap"
                                />
                                <InfoItem
                                    label="Coordinates"
                                    value={
                                        event.latitude && event.longitude
                                            ? `${event.latitude}, ${event.longitude}`
                                            : 'Not specified'
                                    }
                                />
                            </DetailSection>
                            <DetailSection title="Registration information">
                                <InfoItem
                                    label="Registration opens"
                                    value={
                                        event.registration_starts_at
                                            ? formatDateTime(
                                                  event.registration_starts_at,
                                                  event.timezone,
                                              )
                                            : 'Not specified'
                                    }
                                />
                                <InfoItem
                                    label="Registration closes"
                                    value={
                                        event.registration_ends_at
                                            ? formatDateTime(
                                                  event.registration_ends_at,
                                                  event.timezone,
                                              )
                                            : 'Not specified'
                                    }
                                />
                                <InfoItem
                                    label="Participant capacity"
                                    value={
                                        event.capacity
                                            ? String(event.capacity)
                                            : 'No limit set'
                                    }
                                />
                            </DetailSection>
                        </div>
                        <DetailSection title="About this event">
                            <InfoItem
                                label="Description"
                                value={event.description || 'No description.'}
                                valueClassName="whitespace-pre-wrap"
                            />
                        </DetailSection>
                        <DetailSection title="Record details">
                            <div className="grid gap-5 sm:grid-cols-2">
                                <InfoItem
                                    label="Published"
                                    value={
                                        event.published_at
                                            ? formatDateTime(
                                                  event.published_at,
                                                  event.timezone,
                                              )
                                            : 'Not published'
                                    }
                                />
                                <InfoItem
                                    label="Created"
                                    value={
                                        event.created_at
                                            ? formatDateTime(
                                                  event.created_at,
                                                  'UTC',
                                              )
                                            : 'Unknown'
                                    }
                                />
                                <InfoItem
                                    label="Created by"
                                    value={
                                        event.creator?.name ??
                                        'Account no longer available'
                                    }
                                />
                            </div>
                        </DetailSection>
                    </div>
                    <aside className="space-y-4">
                        <Card className="gap-0 overflow-hidden py-0 shadow-none">
                            {event.poster_url ? (
                                <img
                                    src={event.poster_url}
                                    alt={`${event.title} poster`}
                                    className="max-h-[420px] w-full bg-muted/20 object-contain"
                                />
                            ) : (
                                <div className="flex min-h-40 items-center justify-center bg-muted/30 p-6 text-sm text-muted-foreground">
                                    No poster uploaded
                                </div>
                            )}
                        </Card>
                        {event.status === 'draft' && (
                            <p className="rounded-lg border bg-muted/20 p-4 text-sm text-muted-foreground">
                                Draft events are visible to authorized dashboard
                                users. Upload a poster before publishing.
                            </p>
                        )}
                        {event.status === 'cancelled' && (
                            <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
                                This event was cancelled. Its details and poster
                                are retained for reference.
                            </p>
                        )}
                    </aside>
                </div>
            </main>
        </>
    );
}

function StatusBadge({ status }: { status: EventRecord['status'] }) {
    const variant =
        status === 'published'
            ? 'default'
            : status === 'cancelled'
              ? 'destructive'
              : status === 'completed'
                ? 'outline'
                : 'secondary';
    return (
        <Badge variant={variant} className="capitalize">
            {status}
        </Badge>
    );
}

function formatDateTime(value: string, timezone: string): string {
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'full',
        timeStyle: 'short',
        timeZone: timezone,
    }).format(new Date(value));
}

function DetailSection({
    title,
    children,
}: {
    title: string;
    children: ReactNode;
}) {
    return (
        <Card className="gap-0 py-0 shadow-none">
            <CardHeader className="border-b px-5 py-4">
                <CardTitle className="text-base">{title}</CardTitle>
            </CardHeader>
            <CardContent className="p-5">
                <dl className="grid gap-5">{children}</dl>
            </CardContent>
        </Card>
    );
}

function InfoItem({
    label,
    value,
    prominent = false,
    valueClassName,
}: {
    label: string;
    value: string;
    prominent?: boolean;
    valueClassName?: string;
}) {
    return (
        <div className="min-w-0">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd
                className={`${prominent ? 'mt-1 text-lg font-semibold tracking-tight sm:text-xl' : 'mt-1 text-sm font-medium'} break-words ${valueClassName ?? ''}`}
            >
                {value}
            </dd>
        </div>
    );
}
