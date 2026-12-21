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
import CommunityForm from './form';

type CommunityRow = {
    id: number;
    name: string;
    description: string | null;
    is_archived: boolean;
    archived_at: string | null;
    created_at: string | null;
    my_role: 'super_admin' | 'owner' | 'admin' | null;
    members_count: number;
    events_count: number;
    running_schedules_count: number;
    recurring_schedules_count: number;
    can_edit: boolean;
};

type Paginator = {
    data: CommunityRow[];
    links: { url: string | null; label: string; active: boolean }[];
};

export default function CommunitiesIndex({
    communities,
    filters,
    can_create,
}: {
    communities: Paginator;
    filters: Record<string, string | undefined>;
    can_create: boolean;
}) {
    const [createOpen, setCreateOpen] = useState(false);
    const [creating, setCreating] = useState(false);
    const hasFilters = Boolean(filters.search || filters.status);

    return (
        <>
            <Head title="Communities" />
            <main className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Communities
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Manage running communities, member rosters, and
                            community roles.
                        </p>
                    </div>
                    {can_create && (
                        <Dialog
                            open={createOpen}
                            onOpenChange={(open) => {
                                if (!creating || open) setCreateOpen(open);
                            }}
                        >
                            <DialogTrigger asChild>
                                <Button type="button">Create community</Button>
                            </DialogTrigger>
                            <DialogContent
                                className="flex max-h-[calc(100dvh-2rem)] max-w-[640px] flex-col gap-0 overflow-hidden p-0 sm:max-w-[640px]"
                                onEscapeKeyDown={(e) =>
                                    creating && e.preventDefault()
                                }
                                onInteractOutside={(e) =>
                                    creating && e.preventDefault()
                                }
                            >
                                <DialogHeader className="border-b px-5 py-4 pr-14 text-left sm:px-6">
                                    <DialogTitle>Create community</DialogTitle>
                                    <DialogDescription>
                                        Create a new running community and start
                                        managing its members and activities.
                                    </DialogDescription>
                                </DialogHeader>
                                <CommunityForm
                                    embedded
                                    onCancel={() => setCreateOpen(false)}
                                    onSaved={() => setCreateOpen(false)}
                                    onProcessingChange={setCreating}
                                />
                            </DialogContent>
                        </Dialog>
                    )}
                </header>

                <form
                    action="/communities"
                    method="get"
                    className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2 lg:grid-cols-4"
                >
                    <input
                        className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 lg:col-span-2"
                        name="search"
                        placeholder="Search community name"
                        aria-label="Search community name"
                        defaultValue={filters.search}
                    />
                    <select
                        className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        name="status"
                        aria-label="Filter by status"
                        defaultValue={filters.status ?? ''}
                    >
                        <option value="">All statuses</option>
                        <option value="active">Active</option>
                        <option value="archived">Archived</option>
                    </select>
                    <div className="flex gap-2">
                        <Button
                            type="submit"
                            variant="outline"
                            className="h-10 flex-1"
                        >
                            Apply filters
                        </Button>
                        {hasFilters && (
                            <Button
                                type="button"
                                variant="ghost"
                                className="h-10"
                                asChild
                            >
                                <Link href="/communities">Reset</Link>
                            </Button>
                        )}
                    </div>
                </form>

                <section className="overflow-x-auto rounded-xl border">
                    {communities.data.length === 0 ? (
                        <div className="space-y-2 p-10 text-center">
                            <p className="font-medium">No communities found</p>
                            <p className="text-sm text-muted-foreground">
                                {hasFilters
                                    ? 'Try clearing or adjusting your search filters.'
                                    : can_create
                                      ? 'Create your first community to begin managing members, schedules, and events.'
                                      : 'No communities are currently assigned to your account.'}
                            </p>
                        </div>
                    ) : (
                        <table className="w-full min-w-[760px] text-left text-sm">
                            <thead className="border-b bg-muted/40">
                                <tr>
                                    {[
                                        'Community',
                                        'Your access',
                                        'Status',
                                        'Members',
                                        'Schedules & events',
                                        'Actions',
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
                                {communities.data.map((community) => (
                                    <tr
                                        key={community.id}
                                        className="border-b last:border-0"
                                    >
                                        <td className="px-4 py-3">
                                            <div className="min-w-48">
                                                <Link
                                                    href={`/communities/${community.id}`}
                                                    className="font-medium text-foreground underline-offset-4 hover:underline"
                                                >
                                                    {community.name}
                                                </Link>
                                                {community.description && (
                                                    <p className="mt-0.5 max-w-80 truncate text-xs text-muted-foreground">
                                                        {community.description}
                                                    </p>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <RoleBadge
                                                role={community.my_role}
                                            />
                                        </td>
                                        <td className="px-4 py-3">
                                            <Badge
                                                variant={
                                                    community.is_archived
                                                        ? 'secondary'
                                                        : 'default'
                                                }
                                            >
                                                {community.is_archived
                                                    ? 'Archived'
                                                    : 'Active'}
                                            </Badge>
                                        </td>
                                        <td className="px-4 py-3">
                                            {community.members_count}
                                        </td>
                                        <td className="px-4 py-3 text-muted-foreground">
                                            {community.running_schedules_count}{' '}
                                            schedules, {community.events_count}{' '}
                                            events
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex flex-wrap gap-3">
                                                <Link
                                                    className="text-primary underline-offset-4 hover:underline"
                                                    href={`/communities/${community.id}`}
                                                >
                                                    Manage
                                                </Link>
                                                {community.can_edit && (
                                                    <Link
                                                        className="text-primary underline-offset-4 hover:underline"
                                                        href={`/communities/${community.id}/edit`}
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

                <Pagination links={communities.links} />
            </main>
        </>
    );
}

function RoleBadge({ role }: { role: CommunityRow['my_role'] }) {
    if (!role) {
        return <span className="text-muted-foreground">None</span>;
    }

    const label = role === 'super_admin' ? 'Super Admin' : role;

    return (
        <Badge
            variant={
                role === 'owner' || role === 'super_admin'
                    ? 'outline'
                    : 'secondary'
            }
            className="capitalize"
        >
            {label}
        </Badge>
    );
}

function Pagination({ links }: { links: Paginator['links'] }) {
    if (links.length <= 3) {
        return null;
    }

    return (
        <nav
            className="flex flex-wrap gap-2"
            aria-label="Communities pagination"
        >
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
