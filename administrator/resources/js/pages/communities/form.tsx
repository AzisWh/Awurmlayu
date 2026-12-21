import { Head, useForm } from '@inertiajs/react';
import { type FormEvent } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export type CommunityFormRecord = {
    id: number;
    name: string;
    description: string | null;
};

type Values = {
    name: string;
    description: string;
};

const textareaClassName =
    'border-input focus-visible:border-ring focus-visible:ring-ring/50 min-h-28 w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-[3px]';

export default function CommunityForm({
    community,
    embedded = false,
    onCancel,
    onSaved,
    onProcessingChange,
}: {
    community?: CommunityFormRecord;
    embedded?: boolean;
    onCancel?: () => void;
    onSaved?: () => void;
    onProcessingChange?: (processing: boolean) => void;
}) {
    const form = useForm<Values>({
        name: community?.name ?? '',
        description: community?.description ?? '',
    });

    function submit(e: FormEvent) {
        e.preventDefault();
        onProcessingChange?.(true);

        const options = {
            onFinish: () => onProcessingChange?.(false),
            onSuccess: () => {
                if (!community) {
                    form.reset();
                }
                onSaved?.();
            },
        };

        if (community) {
            form.put(`/communities/${community.id}`, options);
        } else {
            form.post('/communities', options);
        }
    }

    const extraErrors = form.errors as Record<string, string | undefined>;

    return (
        <>
            {!embedded && (
                <Head
                    title={community ? 'Edit community' : 'Create community'}
                />
            )}
            <form
                onSubmit={submit}
                className={
                    embedded
                        ? 'flex min-h-0 flex-1 flex-col'
                        : 'mx-auto max-w-3xl space-y-5 p-4 sm:p-6'
                }
            >
                <div
                    className={
                        embedded
                            ? 'min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6'
                            : 'space-y-5'
                    }
                >
                    <section className="space-y-4 rounded-xl border p-4 sm:p-5">
                        <div>
                            <h2 className="font-semibold">Community details</h2>
                            <p className="text-sm text-muted-foreground">
                                {community
                                    ? 'Update the name and overview for this running community.'
                                    : 'You will be assigned as the initial owner of the new community.'}
                            </p>
                        </div>

                        <div className="grid gap-4">
                            <div className="grid min-w-0 gap-2">
                                <Label htmlFor="community_name">
                                    Community name
                                </Label>
                                <Input
                                    id="community_name"
                                    name="name"
                                    type="text"
                                    value={form.data.name}
                                    required
                                    maxLength={255}
                                    placeholder="e.g. Riverfront Runners"
                                    onChange={(e) =>
                                        form.setData('name', e.target.value)
                                    }
                                />
                                <InputError message={form.errors.name} />
                            </div>

                            <div className="grid min-w-0 gap-2">
                                <Label htmlFor="community_description">
                                    Description
                                </Label>
                                <textarea
                                    id="community_description"
                                    name="description"
                                    className={textareaClassName}
                                    value={form.data.description}
                                    maxLength={5000}
                                    placeholder="Optional overview, usual meeting area, or community notes"
                                    onChange={(e) =>
                                        form.setData(
                                            'description',
                                            e.target.value,
                                        )
                                    }
                                />
                                <InputError message={form.errors.description} />
                            </div>
                        </div>
                    </section>

                    {extraErrors.status && (
                        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3">
                            <InputError message={extraErrors.status} />
                        </div>
                    )}
                </div>

                <div
                    className={
                        embedded
                            ? 'flex shrink-0 justify-end gap-2 border-t bg-background px-4 py-3 sm:px-6'
                            : 'flex justify-end gap-2'
                    }
                >
                    <Button
                        type="button"
                        variant="outline"
                        disabled={form.processing}
                        onClick={onCancel}
                    >
                        Cancel
                    </Button>
                    <Button type="submit" disabled={form.processing}>
                        {form.processing
                            ? 'Saving...'
                            : community
                              ? 'Save changes'
                              : 'Create community'}
                    </Button>
                </div>
            </form>
        </>
    );
}
