import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import EventForm from './form';

type Community = { id: number; name: string };
type EventRow = {
    id: number;
    title: string;
    description: string | null;
    poster_url: string | null;
    starts_at: string;
    timezone: string;
    location_name: string;
    status: 'draft' | 'published' | 'cancelled' | 'completed';
    community: Community;
    created_at: string;
    can_edit: boolean;
};
type Paginator = {
    data: EventRow[];
    links: { url: string | null; label: string; active: boolean }[];
};

export default function EventsIndex({
    events,
    communities,
    filters,
}: {
    events: Paginator;
    communities: Community[];
    filters: Record<string, string | undefined>;
}) {
    const [createOpen, setCreateOpen] = useState(false);
    const [creating, setCreating] = useState(false);

    return (
        <>
            <Head title="Events" />
            <main className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Events
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Create and manage community events and their
                            publication lifecycle.
                        </p>
                    </div>
                    <Dialog
                        open={createOpen}
                        onOpenChange={(open) => {
                            if (!creating || open) setCreateOpen(open);
                        }}
                    >
                        <DialogTrigger asChild>
                            <Button type="button">Create event</Button>
                        </DialogTrigger>
                        <DialogContent
                            className="flex max-h-[calc(100dvh-2rem)] max-w-[900px] flex-col gap-0 overflow-hidden p-0 sm:max-w-[900px]"
                            onEscapeKeyDown={(e) =>
                                creating && e.preventDefault()
                            }
                            onInteractOutside={(e) =>
                                creating && e.preventDefault()
                            }
                        >
                            <DialogHeader className="border-b px-5 py-4 pr-14 text-left sm:px-6">
                                <DialogTitle>Create event</DialogTitle>
                                <DialogDescription>
                                    Add event information and save it as a
                                    draft. A poster is required before
                                    publication.
                                </DialogDescription>
                            </DialogHeader>
                            <EventForm
                                communities={communities}
                                embedded
                                onCancel={() => setCreateOpen(false)}
                                onCreated={() => setCreateOpen(false)}
                                onProcessingChange={setCreating}
                            />
                        </DialogContent>
                    </Dialog>
                </header>

                <form
                    action="/events"
                    method="get"
                    className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2 lg:grid-cols-6"
                >
                    <input
                        className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 lg:col-span-2"
                        name="search"
                        placeholder="Search event title"
                        aria-label="Search event title"
                        defaultValue={filters.search}
                    />
                    <select
                        className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        name="community_id"
                        aria-label="Filter by community"
                        defaultValue={filters.community_id ?? ''}
                    >
                        <option value="">All communities</option>
                        {communities.map((community) => (
                            <option key={community.id} value={community.id}>
                                {community.name}
                            </option>
                        ))}
                    </select>
                    <select
                        className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        name="status"
                        aria-label="Filter by status"
                        defaultValue={filters.status ?? ''}
                    >
                        <option value="">All statuses</option>
                        <option value="draft">Draft</option>
                        <option value="published">Published</option>
                        <option value="cancelled">Cancelled</option>
                        <option value="completed">Completed</option>
                    </select>
                    <input
                        className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        type="date"
                        name="from"
                        aria-label="Event date from"
                        defaultValue={filters.from}
                    />
                    <input
                        className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        type="date"
                        name="to"
                        aria-label="Event date to"
                        defaultValue={filters.to}
                    />
                    <Button
                        type="submit"
                        variant="outline"
                        className="lg:col-span-6"
                    >
                        Apply filters
                    </Button>
                </form>

                <section className="overflow-x-auto rounded-xl border">
                    {events.data.length === 0 ? (
                        <div className="space-y-2 p-10 text-center">
                            <p className="font-medium">No events found</p>
                            <p className="text-sm text-muted-foreground">
                                Create an event or adjust your filters.
                            </p>
                        </div>
                    ) : (
                        <table className="w-full min-w-[850px] text-left text-sm">
                            <thead className="border-b bg-muted/40">
                                <tr>
                                    {[
                                        'Event',
                                        'Community',
                                        'Date and time',
                                        'Location',
                                        'Created',
                                        'Status',
                                        '',
                                    ].map((label) => (
                                        <th
                                            key={label}
                                            className="px-4 py-3 font-medium"
                                        >
                                            {label}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {events.data.map((event) => (
                                    <tr
                                        key={event.id}
                                        className="border-b last:border-0"
                                    >
                                        <td className="px-4 py-3">
                                            <div className="flex min-w-52 items-center gap-3">
                                                {event.poster_url ? (
                                                    <img
                                                        src={event.poster_url}
                                                        alt=""
                                                        className="h-12 w-10 shrink-0 rounded border object-cover"
                                                    />
                                                ) : (
                                                    <div
                                                        className="h-12 w-10 shrink-0 rounded border bg-muted/40"
                                                        aria-hidden="true"
                                                    />
                                                )}
                                                <div className="min-w-0">
                                                    <p className="font-medium">
                                                        {event.title}
                                                    </p>
                                                    {event.description && (
                                                        <p className="max-w-60 truncate text-xs text-muted-foreground">
                                                            {event.description}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            {event.community.name}
                                        </td>
                                        <td className="px-4 py-3">
                                            {formatDateTime(
                                                event.starts_at,
                                                event.timezone,
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            {event.location_name}
                                        </td>
                                        <td className="px-4 py-3">
                                            {formatCreatedAt(event.created_at)}
                                        </td>
                                        <td className="px-4 py-3">
                                            <StatusBadge
                                                status={event.status}
                                            />
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex gap-3">
                                                <Link
                                                    className="text-primary underline-offset-4 hover:underline"
                                                    href={`/events/${event.id}`}
                                                >
                                                    View
                                                </Link>
                                                {event.can_edit && (
                                                    <Link
                                                        className="text-primary underline-offset-4 hover:underline"
                                                        href={`/events/${event.id}/edit`}
                                                    >
                                                        Edit
                                                    </Link>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </section>
                <Pagination links={events.links} />
            </main>
        </>
    );
}

export function StatusBadge({ status }: { status: EventRow['status'] }) {
    const variant =
        status === 'published'
            ? 'default'
            : status === 'cancelled'
              ? 'destructive'
              : 'secondary';
    return (
        <Badge variant={variant} className="capitalize">
            {status}
        </Badge>
    );
}

function formatDateTime(value: string, timezone: string): string {
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: timezone,
    }).format(new Date(value));
}

function formatCreatedAt(value: string): string {
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeZone: 'UTC',
    }).format(new Date(value));
}

function Pagination({ links }: { links: Paginator['links'] }) {
    return (
        <nav className="flex flex-wrap gap-2" aria-label="Event pagination">
            {links.map((link, index) =>
                link.url ? (
                    <Link
                        key={index}
                        href={link.url}
                        className={`rounded border px-3 py-2 text-sm ${link.active ? 'bg-primary text-primary-foreground' : ''}`}
                        dangerouslySetInnerHTML={{ __html: link.label }}
                    />
                ) : (
                    <span
                        key={index}
                        className="rounded border px-3 py-2 text-sm text-muted-foreground"
                        dangerouslySetInnerHTML={{ __html: link.label }}
                    />
                ),
            )}
        </nav>
    );
}
