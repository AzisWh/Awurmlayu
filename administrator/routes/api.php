<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CommunityController;
use App\Http\Controllers\Api\V1\CommunityRecurringScheduleController;
use App\Http\Controllers\Api\V1\CommunityScheduleController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->name('api.v1.')->group(function () {
    Route::post('auth/login', [AuthController::class, 'login'])
        ->middleware('throttle:api-login')
        ->name('auth.login');

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('auth/logout', [AuthController::class, 'logout'])->name('auth.logout');
        Route::get('me', [AuthController::class, 'me'])->name('me');

        Route::get('communities', [CommunityController::class, 'index'])->name('communities.index');
        Route::get('communities/{community}', [CommunityController::class, 'show'])->name('communities.show');

        Route::get('communities/{community}/schedules', [CommunityScheduleController::class, 'index'])->name('communities.schedules.index');
        Route::get('communities/{community}/schedules/{schedule}', [CommunityScheduleController::class, 'show'])->name('communities.schedules.show');
        Route::get('communities/{community}/recurring-schedules', [CommunityRecurringScheduleController::class, 'index'])->name('communities.recurring-schedules.index');
        Route::get('communities/{community}/recurring-schedules/{recurringSchedule}', [CommunityRecurringScheduleController::class, 'show'])->name('communities.recurring-schedules.show');
    });
});
