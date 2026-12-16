<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('running_schedules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('community_id')->constrained()->restrictOnDelete();
            $table->foreignId('recurring_schedule_id')->nullable()->constrained()->restrictOnDelete();
            $table->string('title');
            $table->text('description')->nullable();
            $table->date('schedule_date');
            $table->dateTime('starts_at');
            $table->string('timezone', 64)->default('UTC');
            $table->unsignedSmallInteger('duration_minutes')->nullable();
            $table->string('location')->nullable();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->decimal('distance_km', 6, 2)->nullable();
            $table->string('difficulty', 20)->nullable();
            $table->string('status', 20)->default('scheduled');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['recurring_schedule_id', 'schedule_date']);
            $table->index(['community_id', 'schedule_date', 'status']);
            $table->index(['community_id', 'starts_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('running_schedules');
    }
};
