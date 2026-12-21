import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { type FormEvent, useState } from 'react';
import InputError from '@/components/input-error';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type RoleValue = 'owner' | 'admin' | 'member';

type CommunityDetail = {
    id: number;
    name: string;
    description: string | null;
    is_archived: boolean;
    archived_at: string | null;
    created_at: string | null;
    my_role: 'super_admin' | RoleValue | null;
    members_count: number;
    events_count: number;
    running_schedules_count: number;
    recurring_schedules_count: number;
    can_edit: boolean;
    can_archive: boolean;
    can_restore: boolean;
    can_delete: boolean;
    can_manage_members: boolean;
    can_manage_owners: boolean;
};

type MemberRow = {
    id: number;
    role: RoleValue;
    created_at: string | null;
    user: {
        id: number;
        name: string;
        email: string;
    };
    is_last_owner: boolean;
    can_change_role: boolean;
    can_remove: boolean;
};

type MemberPaginator = {
    data: MemberRow[];
    links: { url: string | null; label: string; active: boolean }[];
};

const selectClassName =
    'border-input focus-visible:border-ring focus-visible:ring-ring/50 h-10 rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-[3px]';

export default function CommunityShow({
    community,
    members,
    member_filters,
    assignable_roles,
}: {
    community: CommunityDetail;
    members: MemberPaginator;
    member_filters: Record<string, string | undefined>;
    assignable_roles: RoleValue[];
}) {
    const errors =
        (usePage().props as { errors?: Record<string, string> }).errors ?? {};
    const [addOpen, setAddOpen] = useState(false);
    const [busyAction, setBusyAction] = useState<string | null>(null);
    const hasMemberFilters = Boolean(
        member_filters.member_search || member_filters.member_role,
    );

    const addForm = useForm<{ email: string; role: RoleValue }>({
        email: '',
        role: 'member',
    });

    function submitAddMember(e: FormEvent) {
        e.preventDefault();
        addForm.post(`/communities/${community.id}/members`, {
            preserveScroll: true,
            onSuccess: () => {
                addForm.reset('email');
                addForm.setData('role', 'member');
                setAddOpen(false);
            },
        });
    }

    function runLifecycleAction(
        key: string,
        method: 'patch' | 'delete',
        url: string,
        confirmMessage: string,
    ) {
        if (!window.confirm(confirmMessage)) {
            return;
        }

        setBusyAction(key);
        const options = {
            preserveScroll: method === 'patch',
            onFinish: () => setBusyAction(null),
        };

        if (method === 'patch') {
            router.patch(url, {}, options);
        } else {
            router.delete(url, options);
        }
    }

    function handleRoleChange(member: MemberRow, nextRole: RoleValue) {
        if (nextRole === member.role) {
            return;
        }

        setBusyAction(`role-${member.id}`);
        router.patch(
            `/communities/${community.id}/members/${member.id}`,
            { role: nextRole },
            {
                preserveScroll: true,
                onFinish: () => setBusyAction(null),
            },
        );
    }

    function handleRemoveMember(member: MemberRow) {
        if (
            !window.confirm(
                `Remove ${member.user.name} (${member.user.email}) from ${community.name}?`,
            )
        ) {
            return;
        }

        setBusyAction(`remove-${member.id}`);
        router.delete(`/communities/${community.id}/members/${member.id}`, {
            preserveScroll: true,
            onFinish: () => setBusyAction(null),
        });
    }

    return (
        <>
            <Head title={community.name} />
            <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
                <Link
                    href="/communities"
                    className="inline-flex text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                    Communities
                </Link>

                <header className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-end sm:justify-between">
                    <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge
                                variant={
                                    community.is_archived
                                        ? 'secondary'
                                        : 'default'
                                }
                            >
                                {community.is_archived ? 'Archived' : 'Active'}
                            </Badge>
                            {community.my_role && (
                                <Badge variant="outline" className="capitalize">
                                    {community.my_role === 'super_admin'
                                        ? 'Super Admin'
                                        : community.my_role}
                                </Badge>
                            )}
                        </div>
                        <h1 className="text-2xl font-semibold tracking-tight break-words sm:text-3xl">
                            {community.name}
                        </h1>
                        {community.archived_at && (
                            <p className="text-sm text-muted-foreground">
                                Archived on {formatDate(community.archived_at)}
                            </p>
                        )}
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                        {community.can_edit && (
                            <Button variant="outline" asChild>
                                <Link
                                    href={`/communities/${community.id}/edit`}
                                >
                                    Edit
                                </Link>
                            </Button>
                        )}
                        {community.can_archive && (
                            <Button
                                type="button"
                                variant="outline"
                                disabled={busyAction !== null}
                                onClick={() =>
                                    runLifecycleAction(
                                        'archive',
                                        'patch',
                                        `/communities/${community.id}/archive`,
                                        'Archive this community? Existing schedules, events, and members will be preserved, and edits will be locked until restored.',
                                    )
                                }
                            >
                                {busyAction === 'archive'
                                    ? 'Archiving...'
                                    : 'Archive community'}
                            </Button>
                        )}
                        {community.can_restore && (
                            <Button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() =>
                                    runLifecycleAction(
                                        'restore',
                                        'patch',
                                        `/communities/${community.id}/restore`,
                                        'Restore this community so it can be edited and managed again?',
                                    )
                                }
                            >
                                {busyAction === 'restore'
                                    ? 'Restoring...'
                                    : 'Restore community'}
                            </Button>
                        )}
                        {community.can_delete && (
                            <Button
                                type="button"
                                variant="destructive"
                                disabled={busyAction !== null}
                                onClick={() =>
                                    runLifecycleAction(
                                        'delete',
                                        'delete',
                                        `/communities/${community.id}`,
                                        'Permanently delete this empty community and its memberships? This cannot be undone.',
                                    )
                                }
                            >
                                {busyAction === 'delete'
                                    ? 'Deleting...'
                                    : 'Delete community'}
                            </Button>
                        )}
                    </div>
                </header>

                {(errors.community || errors.status || errors.member) && (
                    <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3">
                        <InputError
                            message={
                                errors.community ??
                                errors.status ??
                                errors.member
                            }
                        />
                    </div>
                )}

                {community.is_archived && (
                    <div className="rounded-lg border bg-muted/30 p-4 text-sm text-muted-foreground">
                        This community is archived. Historical schedules,
                        events, and membership records are preserved. Restore
                        the community to edit details or modify memberships.
                    </div>
                )}

                <div className="grid gap-5 lg:grid-cols-3">
                    <Card className="gap-0 py-0 shadow-none lg:col-span-2">
                        <CardHeader className="border-b px-5 py-4">
                            <CardTitle className="text-base">
                                Community overview
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4 p-5">
                            <div>
                                <p className="text-sm text-muted-foreground">
                                    Description
                                </p>
                                <p className="mt-1 text-sm whitespace-pre-wrap">
                                    {community.description ||
                                        'No description added yet.'}
                                </p>
                            </div>
                            <div className="border-t pt-4 text-sm text-muted-foreground">
                                Created:{' '}
                                <span className="font-medium text-foreground">
                                    {community.created_at
                                        ? formatDate(community.created_at)
                                        : 'Unknown'}
                                </span>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="gap-0 py-0 shadow-none">
                        <CardHeader className="border-b px-5 py-4">
                            <CardTitle className="text-base">
                                Operational records
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-5">
                            <dl className="grid grid-cols-2 gap-4">
                                <StatItem
                                    label="Members"
                                    value={community.members_count}
                                />
                                <StatItem
                                    label="Events"
                                    value={community.events_count}
                                />
                                <StatItem
                                    label="Schedules"
                                    value={community.running_schedules_count}
                                />
                                <StatItem
                                    label="Recurring rules"
                                    value={community.recurring_schedules_count}
                                />
                            </dl>
                        </CardContent>
                    </Card>
                </div>

                <section className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-xl font-semibold tracking-tight">
                                Members
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                View members, assign roles, and manage community
                                access.
                            </p>
                        </div>

                        {community.can_manage_members && (
                            <Dialog
                                open={addOpen}
                                onOpenChange={(open) => {
                                    if (!addForm.processing || open) {
                                        setAddOpen(open);
                                        if (!open) {
                                            addForm.clearErrors();
                                        }
                                    }
                                }}
                            >
                                <DialogTrigger asChild>
                                    <Button type="button">Add member</Button>
                                </DialogTrigger>
                                <DialogContent
                                    className="sm:max-w-[480px]"
                                    onEscapeKeyDown={(e) =>
                                        addForm.processing && e.preventDefault()
                                    }
                                    onInteractOutside={(e) =>
                                        addForm.processing && e.preventDefault()
                                    }
                                >
                                    <DialogHeader>
                                        <DialogTitle>Add member</DialogTitle>
                                        <DialogDescription>
                                            Add an existing registered user to{' '}
                                            {community.name} by email address.
                                        </DialogDescription>
                                    </DialogHeader>
                                    <form
                                        onSubmit={submitAddMember}
                                        className="space-y-4"
                                    >
                                        <div className="grid gap-2">
                                            <Label htmlFor="member_email">
                                                User email
                                            </Label>
                                            <Input
                                                id="member_email"
                                                name="email"
                                                type="email"
                                                required
                                                placeholder="runner@example.com"
                                                value={addForm.data.email}
                                                onChange={(e) =>
                                                    addForm.setData(
                                                        'email',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                            <InputError
                                                message={addForm.errors.email}
                                            />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="member_role_select">
                                                Role
                                            </Label>
                                            <select
                                                id="member_role_select"
                                                name="role"
                                                className={`${selectClassName} w-full capitalize`}
                                                value={addForm.data.role}
                                                onChange={(e) =>
                                                    addForm.setData(
                                                        'role',
                                                        e.target
                                                            .value as RoleValue,
                                                    )
                                                }
                                            >
                                                {assignable_roles.map(
                                                    (role) => (
                                                        <option
                                                            key={role}
                                                            value={role}
                                                        >
                                                            {capitalize(role)}
                                                        </option>
                                                    ),
                                                )}
                                            </select>
                                            <InputError
                                                message={addForm.errors.role}
                                            />
                                        </div>

                                        <div className="flex justify-end gap-2 pt-2">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                disabled={addForm.processing}
                                                onClick={() =>
                                                    setAddOpen(false)
                                                }
                                            >
                                                Cancel
                                            </Button>
                                            <Button
                                                type="submit"
                                                disabled={addForm.processing}
                                            >
                                                {addForm.processing
                                                    ? 'Adding...'
                                                    : 'Add member'}
                                            </Button>
                                        </div>
                                    </form>
                                </DialogContent>
                            </Dialog>
                        )}
                    </div>

                    <form
                        action={`/communities/${community.id}`}
                        method="get"
                        className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2 lg:grid-cols-4"
                    >
                        <input
                            className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 lg:col-span-2"
                            name="member_search"
                            placeholder="Search member name or email"
                            aria-label="Search member name or email"
                            defaultValue={member_filters.member_search}
                        />
                        <select
                            className={selectClassName}
                            name="member_role"
                            aria-label="Filter by role"
                            defaultValue={member_filters.member_role ?? ''}
                        >
                            <option value="">All roles</option>
                            <option value="owner">Owner</option>
                            <option value="admin">Admin</option>
                            <option value="member">Member</option>
                        </select>
                        <div className="flex gap-2">
                            <Button
                                type="submit"
                                variant="outline"
                                className="h-10 flex-1"
                            >
                                Filter members
                            </Button>
                            {hasMemberFilters && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="h-10"
                                    asChild
                                >
                                    <Link href={`/communities/${community.id}`}>
                                        Reset
                                    </Link>
                                </Button>
                            )}
                        </div>
                    </form>

                    <div className="overflow-x-auto rounded-xl border">
                        {members.data.length === 0 ? (
                            <div className="space-y-2 p-8 text-center">
                                <p className="font-medium">No members found</p>
                                <p className="text-sm text-muted-foreground">
                                    {hasMemberFilters
                                        ? 'No members match your current search or role filter.'
                                        : 'Add registered users to build this community roster.'}
                                </p>
                            </div>
                        ) : (
                            <table className="w-full min-w-[700px] text-left text-sm">
                                <thead className="border-b bg-muted/40">
                                    <tr>
                                        {[
                                            'Member',
                                            'Role',
                                            'Joined',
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
                                    {members.data.map((member) => (
                                        <tr
                                            key={member.id}
                                            className="border-b last:border-0"
                                        >
                                            <td className="px-4 py-3">
                                                <p className="font-medium">
                                                    {member.user.name}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {member.user.email}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3">
                                                {member.can_change_role ? (
                                                    <select
                                                        aria-label={`Role for ${member.user.name}`}
                                                        className={`${selectClassName} h-9 min-w-28 capitalize`}
                                                        value={member.role}
                                                        disabled={
                                                            busyAction !== null
                                                        }
                                                        onChange={(e) =>
                                                            handleRoleChange(
                                                                member,
                                                                e.target
                                                                    .value as RoleValue,
                                                            )
                                                        }
                                                    >
                                                        {assignable_roles.map(
                                                            (role) => (
                                                                <option
                                                                    key={role}
                                                                    value={role}
                                                                >
                                                                    {capitalize(
                                                                        role,
                                                                    )}
                                                                </option>
                                                            ),
                                                        )}
                                                    </select>
                                                ) : (
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <Badge
                                                            variant={
                                                                member.role ===
                                                                'owner'
                                                                    ? 'default'
                                                                    : 'secondary'
                                                            }
                                                            className="capitalize"
                                                        >
                                                            {member.role}
                                                        </Badge>
                                                        {member.is_last_owner && (
                                                            <span className="text-xs text-muted-foreground">
                                                                Last owner
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-muted-foreground">
                                                {member.created_at
                                                    ? formatDate(
                                                          member.created_at,
                                                      )
                                                    : 'Unknown'}
                                            </td>
                                            <td className="px-4 py-3">
                                                {member.can_remove ? (
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        disabled={
                                                            busyAction !== null
                                                        }
                                                        onClick={() =>
                                                            handleRemoveMember(
                                                                member,
                                                            )
                                                        }
                                                    >
                                                        {busyAction ===
                                                        `remove-${member.id}`
                                                            ? 'Removing...'
                                                            : 'Remove'}
                                                    </Button>
                                                ) : (
                                                    <span className="text-xs text-muted-foreground">
                                                        Protected
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>

                    <MemberPagination links={members.links} />
                </section>
            </main>
        </>
    );
}

function StatItem({ label, value }: { label: string; value: number }) {
    return (
        <div>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-xl font-semibold tracking-tight">
                {value}
            </dd>
        </div>
    );
}

function capitalize(value: string): string {
    return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatDate(value: string): string {
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeZone: 'UTC',
    }).format(new Date(value));
}

function MemberPagination({ links }: { links: MemberPaginator['links'] }) {
    if (links.length <= 3) {
        return null;
    }

    return (
        <nav className="flex flex-wrap gap-2" aria-label="Members pagination">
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
