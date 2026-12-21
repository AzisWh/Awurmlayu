<?php

namespace App\Services;

use App\Models\Community;
use App\Models\User;
use Carbon\CarbonImmutable;
use DomainException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class CommunityService
{
    public function __construct(
        private readonly CommunityMembershipService $membershipService,
    ) {}

    public function create(User $actor, string $name, ?string $description = null): Community
    {
        Gate::forUser($actor)->authorize('create', Community::class);

        $normalizedDescription = $description !== null && trim($description) !== ''
            ? trim($description)
            : null;

        return $this->membershipService->createCommunity(
            trim($name),
            $actor,
            $normalizedDescription,
        );
    }

    public function update(User $actor, Community $community, string $name, ?string $description = null): Community
    {
        return DB::transaction(function () use ($actor, $community, $name, $description): Community {
            $locked = Community::query()->whereKey($community->id)->lockForUpdate()->firstOrFail();

            Gate::forUser($actor)->authorize('update', $locked);

            if (! $locked->canBeEdited()) {
                throw new DomainException('Archived communities cannot be edited. Restore the community first.');
            }

            $locked->name = trim($name);
            $locked->description = $description !== null && trim($description) !== ''
                ? trim($description)
                : null;
            $locked->save();

            return $locked->refresh();
        });
    }

    public function archive(User $actor, Community $community): Community
    {
        return DB::transaction(function () use ($actor, $community): Community {
            $locked = Community::query()->whereKey($community->id)->lockForUpdate()->firstOrFail();

            Gate::forUser($actor)->authorize('archive', $locked);

            if (! $locked->canBeArchived()) {
                throw new DomainException('This community is already archived.');
            }

            $locked->archived_at = CarbonImmutable::now('UTC');
            $locked->save();

            return $locked->refresh();
        });
    }

    public function restore(User $actor, Community $community): Community
    {
        return DB::transaction(function () use ($actor, $community): Community {
            $locked = Community::query()->whereKey($community->id)->lockForUpdate()->firstOrFail();

            Gate::forUser($actor)->authorize('archive', $locked);

            if (! $locked->canBeRestored()) {
                throw new DomainException('Only archived communities can be restored.');
            }

            $locked->archived_at = null;
            $locked->save();

            return $locked->refresh();
        });
    }

    public function delete(User $actor, Community $community): void
    {
        DB::transaction(function () use ($actor, $community): void {
            $locked = Community::query()->whereKey($community->id)->lockForUpdate()->firstOrFail();

            Gate::forUser($actor)->authorize('delete', $locked);

            if (! $locked->canBeDeleted()) {
                throw new DomainException('Communities with schedules or events cannot be deleted. Archive the community instead.');
            }

            $locked->delete();
        });
    }
}
