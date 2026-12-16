import { Head, Link, router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import EventForm from './form';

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
    community: { id: number; name: string };
};

export default function EventEdit({ event }: { event: EventRecord }) {
    return (
        <>
            <Head title={`Edit ${event.title}`} />
            <main className="mx-auto max-w-4xl space-y-4">
                <div className="px-4 pt-5 sm:px-6">
                    <Link
                        href={`/events/${event.id}`}
                        className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                    >
                        Back to event
                    </Link>
                    <div className="mt-3 flex items-end justify-between gap-3">
                        <div>
                            <h1 className="text-2xl font-semibold tracking-tight">
                                Edit event
                            </h1>
                            <p className="text-sm text-muted-foreground">
                                {event.community.name}
                            </p>
                        </div>
                        <Button variant="outline" asChild>
                            <Link href={`/events/${event.id}`}>Cancel</Link>
                        </Button>
                    </div>
                </div>
                <EventForm
                    event={event}
                    onCancel={() => router.visit(`/events/${event.id}`)}
                />
            </main>
        </>
    );
}
