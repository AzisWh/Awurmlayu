import { Head, Link, router, usePage } from '@inertiajs/react';
import { type ReactNode } from 'react';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type Schedule = {
    id: number;
    title: string;
    description: string | null;
    schedule_date: string;
    starts_at: string;
    timezone: string;
    duration_minutes: number | null;
    location: string | null;
    latitude: string | null;
    longitude: string | null;
    distance_km: string | null;
    difficulty: string | null;
    status: string;
    period: string;
    can_delete: boolean;
    recurring_schedule_id: number | null;
    community: { name: string };
};

export default function ScheduleShow({ schedule }: { schedule: Schedule }) {
    const errors =
        (usePage().props as { errors?: Record<string, string> }).errors ?? {};
    const action = (endpoint: string, message: string) => {
        if (window.confirm(message))
            router.patch(`/schedules/${schedule.id}/${endpoint}`);
    };
    return (
        <>
            <Head title={schedule.title} />
            <main className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
                <Link
                    href="/schedules"
                    className="inline-flex text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                    Running schedules
                </Link>
                <header className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-end sm:justify-between">
                    <div className="min-w-0 space-y-2">
                        <p className="text-sm text-muted-foreground">
                            {schedule.community.name}
                        </p>
                        <h1 className="text-2xl font-semibold tracking-tight break-words sm:text-3xl">
                            {schedule.title}
                        </h1>
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge
                                variant={
                                    schedule.status === 'cancelled'
                                        ? 'secondary'
                                        : schedule.status === 'completed'
                                          ? 'outline'
                                          : 'default'
                                }
                                className="capitalize"
                            >
                                {schedule.status}
                            </Badge>
                            {schedule.recurring_schedule_id && (
                                <Badge variant="outline">
                                    Recurring occurrence
                                </Badge>
                            )}
                            <span className="text-sm text-muted-foreground capitalize">
                                {schedule.period}
                            </span>
                        </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                        {schedule.status === 'scheduled' && (
                            <>
                                <Button variant="outline" asChild>
                                    <Link
                                        href={`/schedules/${schedule.id}/edit`}
                                    >
                                        Edit
                                    </Link>
                                </Button>
                                <Button
                                    variant="outline"
                                    onClick={() =>
                                        action(
                                            'cancel',
                                            'Cancel this running schedule?',
                                        )
                                    }
                                >
                                    Cancel
                                </Button>
                                <Button
                                    variant="outline"
                                    onClick={() =>
                                        action(
                                            'complete',
                                            'Mark this schedule completed?',
                                        )
                                    }
                                >
                                    Complete
                                </Button>
                            </>
                        )}
                        {schedule.can_delete && (
                            <Button
                                variant="destructive"
                                onClick={() => {
                                    if (
                                        window.confirm(
                                            'Permanently delete this future one-time schedule?',
                                        )
                                    )
                                        router.delete(
                                            `/schedules/${schedule.id}`,
                                        );
                                }}
                            >
                                Delete
                            </Button>
                        )}
                    </div>
                </header>
                {(errors.status || errors.schedule) && (
                    <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3">
                        <InputError
                            message={errors.status ?? errors.schedule}
                        />
                    </div>
                )}
                <Card className="gap-0 py-0 shadow-none">
                    <CardHeader className="border-b px-5 py-4 sm:px-6">
                        <CardTitle className="text-base">
                            Schedule information
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-5 sm:px-6">
                        <dl className="grid gap-6 sm:grid-cols-2">
                            <InfoItem
                                label="Date"
                                value={formatScheduleDate(
                                    schedule.schedule_date,
                                )}
                                prominent
                            />
                            <InfoItem
                                label="Start time"
                                value={schedule.starts_at.slice(11, 16)}
                                prominent
                            />
                            <InfoItem
                                label="Timezone"
                                value={schedule.timezone}
                            />
                            <InfoItem
                                label="Estimated duration"
                                value={
                                    schedule.duration_minutes
                                        ? `${schedule.duration_minutes} minutes`
                                        : 'Not specified'
                                }
                            />
                        </dl>
                    </CardContent>
                </Card>

                <div className="grid gap-4 md:grid-cols-2">
                    <DetailSection title="Meeting information">
                        <InfoItem
                            label="Meeting point"
                            value={schedule.location || 'Not specified'}
                        />
                        <InfoItem
                            label="Coordinates"
                            value={
                                schedule.latitude && schedule.longitude
                                    ? `${schedule.latitude}, ${schedule.longitude}`
                                    : 'Not specified'
                            }
                        />
                    </DetailSection>
                    <DetailSection title="Activity information">
                        <InfoItem
                            label="Distance target"
                            value={
                                schedule.distance_km
                                    ? `${schedule.distance_km} km`
                                    : 'Not specified'
                            }
                        />
                        <InfoItem
                            label="Difficulty"
                            value={schedule.difficulty || 'Not specified'}
                        />
                        <InfoItem
                            label="Description"
                            value={schedule.description || 'No description.'}
                            valueClassName="whitespace-pre-wrap"
                        />
                    </DetailSection>
                </div>

                {schedule.recurring_schedule_id && (
                    <Button variant="outline" asChild>
                        <Link
                            href={`/recurring-schedules/${schedule.recurring_schedule_id}`}
                        >
                            View recurring template
                        </Link>
                    </Button>
                )}
            </main>
        </>
    );
}

function formatScheduleDate(value: string): string {
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'full',
        timeZone: 'UTC',
    }).format(new Date(`${value}T12:00:00Z`));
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
                className={
                    prominent
                        ? 'mt-1 text-lg font-semibold tracking-tight break-words sm:text-xl'
                        : `mt-1 text-sm font-medium break-words ${valueClassName ?? ''}`
                }
            >
                {value}
            </dd>
        </div>
    );
}
