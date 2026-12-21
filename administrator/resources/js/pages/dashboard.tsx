import { Head, Link, usePage } from '@inertiajs/react';
import { CalendarDays, Repeat, Ticket, Users } from 'lucide-react';
import { type ComponentType } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { dashboard } from '@/routes';
import type { Auth } from '@/types/auth';

type DashboardOverview = {
    communities: {
        total: number;
        active: number;
        archived: number;
        members_total: number;
    };
    running_schedules: {
        total: number;
        upcoming: number;
        completed: number;
    };
    recurring_schedules: {
        total: number;
        active: number;
        inactive: number;
    };
    events: {
        total: number;
        published: number;
        draft: number;
    };
};

type CommunityBreakdownRow = {
    id: number;
    name: string;
    is_archived: boolean;
    members_count: number;
    running_schedules_count: number;
    recurring_schedules_count: number;
    events_count: number;
};

export default function Dashboard({
    overview,
    community_breakdown,
}: {
    overview: DashboardOverview;
    community_breakdown: CommunityBreakdownRow[];
}) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const user = auth.user;

    return (
        <>
            <Head title="Dashboard" />
            <main className="flex h-full flex-1 flex-col gap-5 p-4 sm:p-6">
                <section className="rounded-xl border border-sidebar-border/70 p-4 dark:border-sidebar-border">
                    <h1 className="text-base font-medium">Your access</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        {user.global_role === 'super_admin'
                            ? 'Super Admin · platform-wide access'
                            : user.community_memberships.length > 0
                              ? user.community_memberships
                                    .map(
                                        ({ role, community }) =>
                                            `${role[0].toUpperCase()}${role.slice(1)} · ${community.name}`,
                                    )
                                    .join('  |  ')
                              : 'No community role assigned'}
                    </p>
                </section>

                <section
                    aria-label="Data overview"
                    className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
                >
                    <OverviewCard
                        title="Communities"
                        total={overview.communities.total}
                        detail={`${overview.communities.active} active, ${overview.communities.members_total} members`}
                        href="/communities"
                        linkLabel="View communities"
                        icon={Users}
                    />
                    <OverviewCard
                        title="Running Schedules"
                        total={overview.running_schedules.total}
                        detail={`${overview.running_schedules.upcoming} upcoming, ${overview.running_schedules.completed} completed`}
                        href="/schedules"
                        linkLabel="View schedules"
                        icon={CalendarDays}
                    />
                    <OverviewCard
                        title="Recurring Schedules"
                        total={overview.recurring_schedules.total}
                        detail={`${overview.recurring_schedules.active} active, ${overview.recurring_schedules.inactive} inactive`}
                        href="/recurring-schedules"
                        linkLabel="View recurring rules"
                        icon={Repeat}
                    />
                    <OverviewCard
                        title="Events"
                        total={overview.events.total}
                        detail={`${overview.events.published} published, ${overview.events.draft} draft`}
                        href="/events"
                        linkLabel="View events"
                        icon={Ticket}
                    />
                </section>

                <Card className="gap-0 py-0 shadow-none">
                    <CardHeader className="flex flex-row items-center justify-between gap-3 border-b px-5 py-4">
                        <div>
                            <CardTitle className="text-base">
                                Overview by community
                            </CardTitle>
                            <p className="mt-0.5 text-sm text-muted-foreground">
                                Totals across the communities you can manage.
                            </p>
                        </div>
                        <Link
                            href="/communities"
                            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                        >
                            All communities
                        </Link>
                    </CardHeader>
                    <CardContent className="p-0">
                        {community_breakdown.length === 0 ? (
                            <div className="space-y-2 p-8 text-center">
                                <p className="font-medium">
                                    No communities yet
                                </p>
                                <p className="text-sm text-muted-foreground">
                                    Create a community to start tracking
                                    schedules, recurring rules, and events.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[680px] text-left text-sm">
                                    <thead className="border-b bg-muted/40">
                                        <tr>
                                            {[
                                                'Community',
                                                'Status',
                                                'Members',
                                                'Running schedules',
                                                'Recurring rules',
                                                'Events',
                                                'Actions',
                                            ].map((label) => (
                                                <th
                                                    key={label}
                                                    className="px-5 py-3 font-medium"
                                                >
                                                    {label}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {community_breakdown.map((row) => (
                                            <tr
                                                key={row.id}
                                                className="border-b last:border-0"
                                            >
                                                <td className="px-5 py-3 font-medium">
                                                    <Link
                                                        href={`/communities/${row.id}`}
                                                        className="underline-offset-4 hover:underline"
                                                    >
                                                        {row.name}
                                                    </Link>
                                                </td>
                                                <td className="px-5 py-3">
                                                    <Badge
                                                        variant={
                                                            row.is_archived
                                                                ? 'secondary'
                                                                : 'default'
                                                        }
                                                    >
                                                        {row.is_archived
                                                            ? 'Archived'
                                                            : 'Active'}
                                                    </Badge>
                                                </td>
                                                <td className="px-5 py-3">
                                                    {row.members_count}
                                                </td>
                                                <td className="px-5 py-3">
                                                    {
                                                        row.running_schedules_count
                                                    }
                                                </td>
                                                <td className="px-5 py-3">
                                                    {
                                                        row.recurring_schedules_count
                                                    }
                                                </td>
                                                <td className="px-5 py-3">
                                                    {row.events_count}
                                                </td>
                                                <td className="px-5 py-3">
                                                    <Link
                                                        href={`/communities/${row.id}`}
                                                        className="text-primary underline-offset-4 hover:underline"
                                                    >
                                                        Manage
                                                    </Link>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </main>
        </>
    );
}

function OverviewCard({
    title,
    total,
    detail,
    href,
    linkLabel,
    icon: Icon,
}: {
    title: string;
    total: number;
    detail: string;
    href: string;
    linkLabel: string;
    icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}) {
    return (
        <Card className="gap-0 py-0 shadow-none">
            <CardContent className="flex h-full flex-col justify-between gap-4 p-5">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <p className="text-sm font-medium text-muted-foreground">
                            {title}
                        </p>
                        <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">
                            {total}
                        </p>
                    </div>
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted/40 text-muted-foreground">
                        <Icon className="size-4" aria-hidden />
                    </div>
                </div>
                <div className="space-y-2 border-t pt-3">
                    <p className="text-xs text-muted-foreground">{detail}</p>
                    <Link
                        href={href}
                        className="inline-flex text-xs font-medium text-primary underline-offset-4 hover:underline"
                    >
                        {linkLabel}
                    </Link>
                </div>
            </CardContent>
        </Card>
    );
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard',
            href: dashboard(),
        },
    ],
};
