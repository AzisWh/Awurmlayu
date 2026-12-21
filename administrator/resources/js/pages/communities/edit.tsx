import { Head, Link, router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import CommunityForm, { type CommunityFormRecord } from './form';

export default function CommunityEdit({
    community,
}: {
    community: CommunityFormRecord;
}) {
    return (
        <>
            <Head title={`Edit ${community.name}`} />
            <main className="mx-auto max-w-3xl space-y-4">
                <div className="px-4 pt-5 sm:px-6">
                    <Link
                        href={`/communities/${community.id}`}
                        className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                    >
                        Back to community
                    </Link>
                    <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
                        <div>
                            <h1 className="text-2xl font-semibold tracking-tight">
                                Edit community
                            </h1>
                            <p className="text-sm text-muted-foreground">
                                {community.name}
                            </p>
                        </div>
                        <Button variant="outline" asChild>
                            <Link href={`/communities/${community.id}`}>
                                Cancel
                            </Link>
                        </Button>
                    </div>
                </div>
                <CommunityForm
                    community={community}
                    onCancel={() =>
                        router.visit(`/communities/${community.id}`)
                    }
                />
            </main>
        </>
    );
}
