<?php

namespace App\Services;

use App\Enums\EventStatus;
use App\Models\Community;
use App\Models\Event;
use App\Models\User;
use Carbon\CarbonImmutable;
use DateTimeZone;
use DomainException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

class EventService
{
    private const POSTER_DISK = 'local';

    /** @param array<string, mixed> $data */
    public function create(Community $community, User $creator, array $data): Event
    {
        $poster = $data['poster'] ?? null;
        unset($data['poster'], $data['community_id'], $data['remove_poster'], $data['poster_path'], $data['status'], $data['published_at'], $data['created_by']);

        $posterPath = $poster instanceof UploadedFile ? $this->storePoster($poster) : null;

        try {
            return DB::transaction(function () use ($community, $creator, $data, $posterPath): Event {
                $community = Community::query()->lockForUpdate()->findOrFail($community->id);
                $attributes = $this->eventAttributes($data);
                $attributes['community_id'] = $community->id;
                $attributes['created_by'] = $creator->id;
                $attributes['slug'] = $this->uniqueSlug($community, $attributes['title']);
                $attributes['poster_path'] = $posterPath;

                return $community->events()->create($attributes);
            });
        } catch (Throwable $exception) {
            $this->deletePoster($posterPath);
            throw $exception;
        }
    }

    /** @param array<string, mixed> $data */
    public function update(Event $event, array $data): Event
    {
        $event->refresh();
        $this->ensureEditable($event);

        $poster = $data['poster'] ?? null;
        $removePoster = filter_var($data['remove_poster'] ?? false, FILTER_VALIDATE_BOOL);
        unset($data['poster'], $data['remove_poster'], $data['community_id'], $data['poster_path'], $data['status'], $data['published_at'], $data['created_by']);

        if ($removePoster && ! $poster instanceof UploadedFile && $event->status === EventStatus::Published) {
            throw new DomainException('A published event must keep a poster.');
        }

        $newPosterPath = $poster instanceof UploadedFile ? $this->storePoster($poster) : null;
        $oldPosterPath = $event->poster_path;

        try {
            $event = DB::transaction(function () use ($event, $data, $newPosterPath, $removePoster): Event {
                $event->refresh();
                $this->ensureEditable($event);
                $attributes = $this->eventAttributes($data);
                $attributes['slug'] = $this->uniqueSlug($event->community, $attributes['title'], $event->id);

                if ($newPosterPath !== null) {
                    $attributes['poster_path'] = $newPosterPath;
                } elseif ($removePoster) {
                    $attributes['poster_path'] = null;
                }

                $event->fill($attributes);
                $event->save();

                return $event->refresh();
            });
        } catch (Throwable $exception) {
            $this->deletePoster($newPosterPath);
            throw $exception;
        }

        if ($oldPosterPath !== null && $oldPosterPath !== $event->poster_path) {
            $this->deletePoster($oldPosterPath);
        }

        return $event;
    }

    public function publish(Event $event): Event
    {
        $event->refresh();
        if ($event->status === EventStatus::Published) {
            return $event;
        }
        if (! $event->canBePublished()) {
            throw new DomainException('Only draft events can be published.');
        }
        if ($event->poster_path === null || ! Storage::disk(self::POSTER_DISK)->exists($event->poster_path)) {
            throw new DomainException('A valid poster is required before publishing.');
        }
        if (! in_array(Storage::disk(self::POSTER_DISK)->mimeType($event->poster_path), ['image/jpeg', 'image/png', 'image/webp'], true)) {
            throw new DomainException('A valid poster is required before publishing.');
        }
        if (trim($event->title) === '' || trim($event->location_name) === '') {
            throw new DomainException('Event title and location are required before publishing.');
        }
        if ($event->ends_at->lessThanOrEqualTo($event->starts_at)) {
            throw new DomainException('The event end must be later than its start.');
        }
        if (! in_array($event->timezone, DateTimeZone::listIdentifiers(DateTimeZone::ALL_WITH_BC), true)) {
            throw new DomainException('The event timezone is invalid.');
        }
        if ($event->registration_starts_at && $event->registration_ends_at
            && $event->registration_ends_at->lessThanOrEqualTo($event->registration_starts_at)
        ) {
            throw new DomainException('The registration end must be later than its start.');
        }
        if ($event->capacity !== null && $event->capacity < 1) {
            throw new DomainException('Event capacity must be a positive integer.');
        }

        $event->status = EventStatus::Published;
        $event->published_at ??= CarbonImmutable::now('UTC');
        $event->save();

        return $event->refresh();
    }

    public function cancel(Event $event): Event
    {
        return $this->transitionPublished($event, EventStatus::Cancelled);
    }

    public function complete(Event $event): Event
    {
        return $this->transitionPublished($event, EventStatus::Completed);
    }

    public function delete(Event $event): void
    {
        $event->refresh();
        if (! $event->canBeDeleted()) {
            throw new DomainException('Only draft events can be deleted.');
        }

        $posterPath = $event->poster_path;
        DB::transaction(fn () => $event->delete());
        $this->deletePoster($posterPath);
    }

    private function transitionPublished(Event $event, EventStatus $status): Event
    {
        $event->refresh();
        $canTransition = $status === EventStatus::Cancelled
            ? $event->canBeCancelled()
            : $event->canBeCompleted();

        if (! $canTransition) {
            throw new DomainException('Only published events can be cancelled or completed.');
        }

        $event->status = $status;
        $event->save();

        return $event->refresh();
    }

    private function ensureEditable(Event $event): void
    {
        if (! $event->canBeEdited()) {
            throw new DomainException('Cancelled or completed events cannot be edited.');
        }
    }

    /** @param array<string, mixed> $data
     * @return array<string, mixed>
     */
    private function eventAttributes(array $data): array
    {
        $timezone = $data['timezone'];
        foreach ([
            'starts_at_local' => 'starts_at',
            'ends_at_local' => 'ends_at',
            'registration_starts_at_local' => 'registration_starts_at',
            'registration_ends_at_local' => 'registration_ends_at',
        ] as $local => $utc) {
            $value = $data[$local] ?? null;
            $data[$utc] = $value === null ? null : CarbonImmutable::parse($value, $timezone)->utc()->toDateTimeString();
            unset($data[$local]);
        }

        return $data;
    }

    private function uniqueSlug(Community $community, string $title, ?int $exceptEventId = null): string
    {
        $base = Str::substr(Str::slug($title), 0, 240);
        $base = $base !== '' ? $base : 'event';
        $slug = $base;
        $suffix = 2;

        while ($community->events()->where('slug', $slug)
            ->when($exceptEventId, fn ($query) => $query->whereKeyNot($exceptEventId))
            ->exists()
        ) {
            $slug = Str::substr($base, 0, 240 - strlen((string) $suffix) - 1).'-'.$suffix;
            $suffix++;
        }

        return $slug;
    }

    private function storePoster(UploadedFile $poster): string
    {
        $path = $poster->store('event-posters', self::POSTER_DISK);
        if (! is_string($path)) {
            throw new DomainException('The poster could not be stored. Please try again.');
        }

        return $path;
    }

    private function deletePoster(?string $path): void
    {
        if ($path === null || ! Storage::disk(self::POSTER_DISK)->exists($path)) {
            return;
        }

        try {
            if (! Storage::disk(self::POSTER_DISK)->delete($path)) {
                Log::warning('An event poster could not be deleted after an event change.');
            }
        } catch (Throwable) {
            Log::warning('An event poster could not be deleted after an event change.');
        }
    }
}
