import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import ScheduleForm from './form';

type Community = { id: number; name: string };
type Schedule = {
    id: number;
    title: string;
    schedule_date: string;
    starts_at: string;
    status: string;
    period: string;
    community: Community;
    location: string | null;
    recurring_schedule_id: number | null;
};
type Paginator = {
    data: Schedule[];
    current_page: number;
    last_page: number;
    links: { url: string | null; label: string; active: boolean }[];
};

export default function SchedulesIndex({
    schedules,
    communities,
    filters,
}: {
    schedules: Paginator;
    communities: Community[];
    filters: Record<string, string | undefined>;
}) {
    const [createOpen, setCreateOpen] = useState(false);
    const [creating, setCreating] = useState(false);

    return (
        <>
            <Head title="Running schedules" />
            <main className="mx-auto max-w-7xl space-y-5 p-4">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold">
                            Running schedules
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Individual running activities, including generated
                            recurring occurrences.
                        </p>
                    </div>
                    <Dialog
                        open={createOpen}
                        onOpenChange={(open) => {
                            if (!creating || open) setCreateOpen(open);
                        }}
                    >
                        <DialogTrigger asChild>
                            <Button type="button">Create schedule</Button>
                        </DialogTrigger>
                        <DialogContent
                            className="flex max-h-[calc(100dvh-2rem)] max-w-[720px] flex-col gap-0 overflow-hidden p-0 sm:max-w-[720px]"
                            onEscapeKeyDown={(event) => {
                                if (creating) event.preventDefault();
                            }}
                            onInteractOutside={(event) => {
                                if (creating) event.preventDefault();
                            }}
                        >
                            <DialogHeader className="border-b px-5 py-4 pr-14 text-left sm:px-6">
                                <DialogTitle>
                                    Create running schedule
                                </DialogTitle>
                                <DialogDescription>
                                    Plan a one-time run for one of your
                                    communities.
                                </DialogDescription>
                            </DialogHeader>
                            <ScheduleForm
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
                    className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2 lg:grid-cols-6"
                    method="get"
                    action="/schedules"
                >
                    <input
                        className="h-9 rounded-md border bg-background px-3 text-sm"
                        name="search"
                        placeholder="Search title"
                        defaultValue={filters.search}
                    />
                    <select
                        className="h-9 rounded-md border bg-background px-3 text-sm"
                        name="community_id"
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
                        className="h-9 rounded-md border bg-background px-3 text-sm"
                        name="status"
                        defaultValue={filters.status ?? ''}
                    >
                        <option value="">All statuses</option>
                        <option value="scheduled">Scheduled</option>
                        <option value="cancelled">Cancelled</option>
                        <option value="completed">Completed</option>
                    </select>
                    <input
                        className="h-9 rounded-md border bg-background px-3 text-sm"
                        type="date"
                        name="from"
                        defaultValue={filters.from}
                        aria-label="From date"
                    />
                    <input
                        className="h-9 rounded-md border bg-background px-3 text-sm"
                        type="date"
                        name="to"
                        defaultValue={filters.to}
                        aria-label="To date"
                    />
                    <select
                        className="h-9 rounded-md border bg-background px-3 text-sm"
                        name="period"
                        defaultValue={filters.period ?? 'all'}
                    >
                        <option value="all">All dates</option>
                        <option value="upcoming">Upcoming</option>
                        <option value="past">Past</option>
                    </select>
                    <Button
                        type="submit"
                        variant="outline"
                        className="lg:col-span-6"
                    >
                        Apply filters
                    </Button>
                </form>
                <section className="overflow-x-auto rounded-xl border">
                    {schedules.data.length === 0 ? (
                        <p className="p-8 text-center text-sm text-muted-foreground">
                            No running schedules match these filters.
                        </p>
                    ) : (
                        <table className="w-full text-left text-sm">
                            <thead className="border-b bg-muted/40">
                                <tr>
                                    {[
                                        'Activity',
                                        'Community',
                                        'Date and time',
                                        'Location',
                                        'Period',
                                        'Status',
                                        '',
                                    ].map((head) => (
                                        <th
                                            key={head}
                                            className="px-4 py-3 font-medium"
                                        >
                                            {head}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {schedules.data.map((schedule) => (
                                    <tr
                                        key={schedule.id}
                                        className="border-b last:border-0"
                                    >
                                        <td className="px-4 py-3 font-medium">
                                            {schedule.title}
                                            {schedule.recurring_schedule_id && (
                                                <span className="ml-2 rounded bg-muted px-2 py-1 text-xs">
                                                    Recurring occurrence
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            {schedule.community.name}
                                        </td>
                                        <td className="px-4 py-3">
                                            {schedule.schedule_date} ·{' '}
                                            {schedule.starts_at.slice(11, 16)}
                                        </td>
                                        <td className="px-4 py-3">
                                            {schedule.location || '—'}
                                        </td>
                                        <td className="px-4 py-3 capitalize">
                                            {schedule.period}
                                        </td>
                                        <td className="px-4 py-3 capitalize">
                                            {schedule.status}
                                        </td>
                                        <td className="px-4 py-3">
                                            <Link
                                                className="underline"
                                                href={`/schedules/${schedule.id}`}
                                            >
                                                View
                                            </Link>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </section>
                <Pagination links={schedules.links} />
            </main>
        </>
    );
}

function Pagination({ links }: { links: Paginator['links'] }) {
    return (
        <nav className="flex flex-wrap gap-2" aria-label="Pagination">
            {links.map((link, i) =>
                link.url ? (
                    <Link
                        key={i}
                        href={link.url}
                        className={`rounded border px-3 py-2 text-sm ${link.active ? 'bg-primary text-primary-foreground' : ''}`}
                        dangerouslySetInnerHTML={{ __html: link.label }}
                    />
                ) : (
                    <span
                        key={i}
                        className="rounded border px-3 py-2 text-sm text-muted-foreground"
                        dangerouslySetInnerHTML={{ __html: link.label }}
                    />
                ),
            )}
        </nav>
    );
}
