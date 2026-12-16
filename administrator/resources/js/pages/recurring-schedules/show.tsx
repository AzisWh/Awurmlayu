import { Head, Link, router } from '@inertiajs/react';
import { type ReactNode, useState } from 'react';
import { recurrencePattern } from './recurrence-pattern';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import RecurringScheduleForm from './form';

type Occurrence = {
    id: number;
    title: string;
    schedule_date: string;
    starts_at: string;
    status: string;
};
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
    community: { id: number; name: string };
};

export default function RecurringScheduleShow({
    template,
    occurrences,
}: {
    template: Template;
    occurrences: { data: Occurrence[] };
}) {
    const [editOpen, setEditOpen] = useState(false);
    const [saving, setSaving] = useState(false);

    function toggleActive() {
        if (
            template.is_active &&
            !window.confirm(
                'Deactivate this template? Existing occurrences will remain, and no future occurrences will be generated.',
            )
        ) {
            return;
        }

        router.patch(`/recurring-schedules/${template.id}/active`, {
            is_active: !template.is_active,
        });
    }

    return (
        <>
            <Head title={template.title} />
            <main className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
                <Link
                    href="/recurring-schedules"
                    className="inline-flex text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                    Recurring Schedules
                </Link>

                <header className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-end sm:justify-between">
                    <div className="min-w-0 space-y-2">
                        <p className="text-sm text-muted-foreground">
                            {template.community.name}
                        </p>
                        <h1 className="text-2xl font-semibold tracking-tight break-words sm:text-3xl">
                            {template.title}
                        </h1>
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge
                                variant={
                                    template.is_active ? 'default' : 'secondary'
                                }
                            >
                                {template.is_active ? 'Active' : 'Inactive'}
                            </Badge>
                            <Badge variant="outline">Recurring template</Badge>
                        </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                        <Dialog
                            open={editOpen}
                            onOpenChange={(open) => {
                                if (!saving || open) setEditOpen(open);
                            }}
                        >
                            <DialogTrigger asChild>
                                <Button type="button" variant="outline">
                                    Edit
                                </Button>
                            </DialogTrigger>
                            <DialogContent
                                className="flex max-h-[calc(100dvh-2rem)] max-w-[800px] flex-col gap-0 overflow-hidden p-0 sm:max-w-[800px]"
                                onEscapeKeyDown={(event) => {
                                    if (saving) event.preventDefault();
                                }}
                                onInteractOutside={(event) => {
                                    if (saving) event.preventDefault();
                                }}
                            >
                                <DialogHeader className="border-b px-5 py-4 pr-14 text-left sm:px-6">
                                    <DialogTitle>
                                        Edit recurring schedule
                                    </DialogTitle>
                                    <DialogDescription>
                                        Changes apply to dates that have not
                                        generated yet. Existing occurrences
                                        remain unchanged.
                                    </DialogDescription>
                                </DialogHeader>
                                <RecurringScheduleForm
                                    template={template}
                                    embedded
                                    onCancel={() => setEditOpen(false)}
                                    onCreated={() => setEditOpen(false)}
                                    onProcessingChange={setSaving}
                                />
                            </DialogContent>
                        </Dialog>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={toggleActive}
                        >
                            {template.is_active ? 'Deactivate' : 'Activate'}
                        </Button>
                    </div>
                </header>

                <Card className="gap-0 overflow-hidden border-primary/20 bg-primary/[0.03] py-0 shadow-none">
                    <CardHeader className="border-b border-primary/10 px-5 py-4 sm:px-6">
                        <CardTitle className="text-base">
                            Recurrence overview
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-6 p-5 sm:grid-cols-2 sm:px-6">
                        <div className="sm:col-span-2">
                            <p className="text-sm text-muted-foreground">
                                {template.frequency === 'daily'
                                    ? 'Daily schedule'
                                    : template.frequency === 'weekly'
                                      ? 'Weekly schedule'
                                      : 'Monthly schedule'}
                            </p>
                            <p className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">
                                {recurrencePattern(
                                    template.frequency,
                                    template.weekdays,
                                    template.day_of_month,
                                )}
                            </p>
                        </div>
                        <InfoItem
                            label="Local start time"
                            value={template.start_time.slice(0, 5)}
                            prominent
                        />
                        <InfoItem label="Timezone" value={template.timezone} />
                        <InfoItem
                            label="Starts on"
                            value={formatDate(template.starts_on)}
                        />
                        <InfoItem
                            label="Ends on"
                            value={
                                template.ends_on
                                    ? formatDate(template.ends_on)
                                    : 'No end date'
                            }
                        />
                    </CardContent>
                </Card>

                <div className="grid gap-4 md:grid-cols-2">
                    <DetailSection title="Schedule details">
                        <InfoItem
                            label="Estimated duration"
                            value={
                                template.duration_minutes
                                    ? `${template.duration_minutes} minutes`
                                    : 'Not specified'
                            }
                        />
                        <InfoItem
                            label="Meeting point"
                            value={template.location || 'Not specified'}
                        />
                        {(template.latitude || template.longitude) && (
                            <InfoItem
                                label="Coordinates"
                                value={`${template.latitude ?? '—'}, ${template.longitude ?? '—'}`}
                            />
                        )}
                    </DetailSection>
                    <DetailSection title="Running details">
                        <InfoItem
                            label="Distance target"
                            value={
                                template.distance_km
                                    ? `${template.distance_km} km`
                                    : 'Not specified'
                            }
                        />
                        <InfoItem
                            label="Difficulty"
                            value={template.difficulty || 'Not specified'}
                        />
                        <InfoItem
                            label="Description"
                            value={template.description || 'No description.'}
                            valueClassName="whitespace-pre-wrap"
                        />
                    </DetailSection>
                </div>

                <section
                    className="space-y-3"
                    aria-labelledby="generated-title"
                >
                    <div>
                        <h2
                            id="generated-title"
                            className="text-lg font-semibold"
                        >
                            Generated schedules
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            This template creates separate running schedule
                            occurrences. Template edits do not change
                            occurrences that already exist.
                        </p>
                    </div>
                    {occurrences.data.length === 0 ? (
                        <p className="rounded-xl border p-6 text-sm text-muted-foreground">
                            No occurrences generated yet.
                        </p>
                    ) : (
                        <div className="divide-y rounded-xl border">
                            {occurrences.data.map((item) => (
                                <div
                                    key={item.id}
                                    className="flex flex-wrap items-center justify-between gap-3 p-4"
                                >
                                    <div className="min-w-0">
                                        <p className="font-medium break-words">
                                            {item.title}
                                        </p>
                                        <p className="text-sm text-muted-foreground">
                                            {formatDate(item.schedule_date)} ·{' '}
                                            {item.starts_at.slice(11, 16)} ·{' '}
                                            <span className="capitalize">
                                                {item.status}
                                            </span>
                                        </p>
                                    </div>
                                    <Button variant="outline" asChild>
                                        <Link href={`/schedules/${item.id}`}>
                                            Manage occurrence
                                        </Link>
                                    </Button>
                                </div>
                            ))}
                        </div>
                    )}
                    {occurrences.data.length > 0 && (
                        <p className="text-sm text-muted-foreground">
                            Each occurrence can be managed independently.
                        </p>
                    )}
                </section>
                <Button variant="outline" asChild>
                    <Link href="/recurring-schedules">
                        Back to recurring schedules
                    </Link>
                </Button>
            </main>
        </>
    );
}

function formatDate(value: string): string {
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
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
