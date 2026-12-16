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
import RecurringScheduleForm from './form';
import { recurrencePattern } from './recurrence-pattern';

type Community = { id: number; name: string };
type Template = {
    id: number;
    title: string;
    description: string | null;
    frequency: string;
    weekdays: number[] | null;
    day_of_month: number | null;
    start_time: string;
    timezone: string;
    is_active: boolean;
    starts_on: string;
    ends_on: string | null;
    community: Community;
};
type Paginator = {
    data: Template[];
    links: { url: string | null; label: string; active: boolean }[];
};

export default function RecurringSchedulesIndex({
    templates,
    communities,
    filters,
}: {
    templates: Paginator;
    communities: Community[];
    filters: Record<string, string | undefined>;
}) {
    const [createOpen, setCreateOpen] = useState(false);
    const [creating, setCreating] = useState(false);

    return (
        <>
            <Head title="Recurring schedules" />
            <main className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Recurring Schedules
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Manage recurring running schedule templates for your
                            communities.
                        </p>
                    </div>
                    <Dialog
                        open={createOpen}
                        onOpenChange={(open) => {
                            if (!creating || open) setCreateOpen(open);
                        }}
                    >
                        <DialogTrigger asChild>
                            <Button type="button">
                                Create recurring schedule
                            </Button>
                        </DialogTrigger>
                        <DialogContent
                            className="flex max-h-[calc(100dvh-2rem)] max-w-[800px] flex-col gap-0 overflow-hidden p-0 sm:max-w-[800px]"
                            onEscapeKeyDown={(event) => {
                                if (creating) event.preventDefault();
                            }}
                            onInteractOutside={(event) => {
                                if (creating) event.preventDefault();
                            }}
                        >
                            <DialogHeader className="border-b px-5 py-4 pr-14 text-left sm:px-6">
                                <DialogTitle>
                                    Create recurring schedule
                                </DialogTitle>
                                <DialogDescription>
                                    Set the template rules. Each matching date
                                    creates a separate running schedule.
                                </DialogDescription>
                            </DialogHeader>
                            <RecurringScheduleForm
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
                    className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2 lg:grid-cols-5"
                    method="get"
                    action="/recurring-schedules"
                >
                    <input
                        className="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        name="search"
                        placeholder="Search title"
                        aria-label="Search recurring schedule templates"
                        defaultValue={filters.search}
                    />
                    <select
                        className="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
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
                        className="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        name="active"
                        aria-label="Filter by status"
                        defaultValue={filters.active ?? ''}
                    >
                        <option value="">All statuses</option>
                        <option value="1">Active</option>
                        <option value="0">Inactive</option>
                    </select>
                    <select
                        className="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        name="frequency"
                        aria-label="Filter by recurrence frequency"
                        defaultValue={filters.frequency ?? ''}
                    >
                        <option value="">All frequencies</option>
                        <option value="daily">Daily</option>
                        <option value="weekly">Weekly</option>
                        <option value="monthly">Monthly</option>
                    </select>
                    <Button type="submit" variant="outline">
                        Apply filters
                    </Button>
                </form>

                <section
                    className="overflow-x-auto rounded-xl border"
                    aria-label="Recurring schedule templates"
                >
                    {templates.data.length === 0 ? (
                        <p className="p-8 text-center text-sm text-muted-foreground">
                            No recurring templates match these filters.
                        </p>
                    ) : (
                        <table className="w-full min-w-[900px] text-left text-sm">
                            <thead className="border-b bg-muted/40">
                                <tr>
                                    {[
                                        'Template',
                                        'Community',
                                        'Recurrence',
                                        'Schedule time',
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
                                {templates.data.map((template) => (
                                    <tr
                                        key={template.id}
                                        className="border-b last:border-0"
                                    >
                                        <td className="max-w-72 px-4 py-3 align-top">
                                            <p className="font-medium">
                                                {template.title}
                                            </p>
                                            {template.description && (
                                                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                                                    {template.description}
                                                </p>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 align-top">
                                            {template.community.name}
                                        </td>
                                        <td className="px-4 py-3 align-top">
                                            <Badge
                                                variant="outline"
                                                className="capitalize"
                                            >
                                                {template.frequency}
                                            </Badge>
                                            <p className="mt-1 text-sm text-muted-foreground">
                                                {recurrencePattern(
                                                    template.frequency,
                                                    template.weekdays,
                                                    template.day_of_month,
                                                )}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3 align-top">
                                            <p className="font-medium">
                                                {template.start_time.slice(
                                                    0,
                                                    5,
                                                )}
                                            </p>
                                            <p className="mt-1 text-sm text-muted-foreground">
                                                {template.timezone}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3 align-top">
                                            <p>{template.starts_on}</p>
                                            <p className="mt-1 text-sm text-muted-foreground">
                                                {template.ends_on
                                                    ? `Through ${template.ends_on}`
                                                    : 'No end date'}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3 align-top">
                                            <Badge
                                                variant={
                                                    template.is_active
                                                        ? 'default'
                                                        : 'secondary'
                                                }
                                            >
                                                {template.is_active
                                                    ? 'Active'
                                                    : 'Inactive'}
                                            </Badge>
                                        </td>
                                        <td className="px-4 py-3 align-top">
                                            <Link
                                                className="font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                                href={`/recurring-schedules/${template.id}`}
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

                <nav className="flex flex-wrap gap-2" aria-label="Pagination">
                    {templates.links.map((link, i) =>
                        link.url ? (
                            <Link
                                key={i}
                                href={link.url}
                                className={`rounded-md border border-input px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${link.active ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'}`}
                                dangerouslySetInnerHTML={{
                                    __html: link.label,
                                }}
                            />
                        ) : null,
                    )}
                </nav>
            </main>
        </>
    );
}
