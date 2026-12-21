<?php

use App\Http\Controllers\CommunityController;
use App\Http\Controllers\CommunityMemberController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\EventController;
use App\Http\Controllers\RecurringScheduleController;
use App\Http\Controllers\RunningScheduleController;
use Illuminate\Support\Facades\Route;

Route::redirect('/', '/dashboard')->name('home');

Route::middleware(['auth', 'verified', 'can:access-dashboard'])->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');

    Route::get('communities', [CommunityController::class, 'index'])->name('communities.index');
    Route::post('communities', [CommunityController::class, 'store'])->name('communities.store');
    Route::get('communities/{community}/edit', [CommunityController::class, 'edit'])->name('communities.edit');
    Route::get('communities/{community}', [CommunityController::class, 'show'])->name('communities.show');
    Route::put('communities/{community}', [CommunityController::class, 'update'])->name('communities.update');
    Route::patch('communities/{community}/archive', [CommunityController::class, 'archive'])->name('communities.archive');
    Route::patch('communities/{community}/restore', [CommunityController::class, 'restore'])->name('communities.restore');
    Route::delete('communities/{community}', [CommunityController::class, 'destroy'])->name('communities.destroy');

    Route::post('communities/{community}/members', [CommunityMemberController::class, 'store'])->name('communities.members.store');
    Route::patch('communities/{community}/members/{membership}', [CommunityMemberController::class, 'update'])->name('communities.members.update');
    Route::delete('communities/{community}/members/{membership}', [CommunityMemberController::class, 'destroy'])->name('communities.members.destroy');

    Route::get('schedules', [RunningScheduleController::class, 'index'])->name('schedules.index');
    Route::get('schedules/create', [RunningScheduleController::class, 'create'])->name('schedules.create');
    Route::post('schedules', [RunningScheduleController::class, 'store'])->name('schedules.store');
    Route::get('schedules/{schedule}', [RunningScheduleController::class, 'show'])->name('schedules.show');
    Route::get('schedules/{schedule}/edit', [RunningScheduleController::class, 'edit'])->name('schedules.edit');
    Route::put('schedules/{schedule}', [RunningScheduleController::class, 'update'])->name('schedules.update');
    Route::patch('schedules/{schedule}/cancel', [RunningScheduleController::class, 'cancel'])->name('schedules.cancel');
    Route::patch('schedules/{schedule}/complete', [RunningScheduleController::class, 'complete'])->name('schedules.complete');
    Route::delete('schedules/{schedule}', [RunningScheduleController::class, 'destroy'])->name('schedules.destroy');

    Route::get('recurring-schedules', [RecurringScheduleController::class, 'index'])->name('recurring-schedules.index');
    Route::get('recurring-schedules/create', [RecurringScheduleController::class, 'create'])->name('recurring-schedules.create');
    Route::post('recurring-schedules', [RecurringScheduleController::class, 'store'])->name('recurring-schedules.store');
    Route::get('recurring-schedules/{recurringSchedule}', [RecurringScheduleController::class, 'show'])->name('recurring-schedules.show');
    Route::get('recurring-schedules/{recurringSchedule}/edit', [RecurringScheduleController::class, 'edit'])->name('recurring-schedules.edit');
    Route::put('recurring-schedules/{recurringSchedule}', [RecurringScheduleController::class, 'update'])->name('recurring-schedules.update');
    Route::patch('recurring-schedules/{recurringSchedule}/active', [RecurringScheduleController::class, 'toggle'])->name('recurring-schedules.active');

    Route::get('events', [EventController::class, 'index'])->name('events.index');
    Route::post('events', [EventController::class, 'store'])->name('events.store');
    Route::get('events/{event}/poster', [EventController::class, 'poster'])->name('events.poster');
    Route::get('events/{event}/edit', [EventController::class, 'edit'])->name('events.edit');
    Route::get('events/{event}', [EventController::class, 'show'])->name('events.show');
    Route::put('events/{event}', [EventController::class, 'update'])->name('events.update');
    Route::patch('events/{event}/publish', [EventController::class, 'publish'])->name('events.publish');
    Route::patch('events/{event}/cancel', [EventController::class, 'cancel'])->name('events.cancel');
    Route::patch('events/{event}/complete', [EventController::class, 'complete'])->name('events.complete');
    Route::delete('events/{event}', [EventController::class, 'destroy'])->name('events.destroy');
});

require __DIR__.'/settings.php';
