<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('communities', function (Blueprint $table) {
            $table->text('description')->nullable()->after('name');
            $table->timestamp('archived_at')->nullable()->after('description');

            $table->index('archived_at');
        });
    }

    public function down(): void
    {
        Schema::table('communities', function (Blueprint $table) {
            $table->dropIndex(['archived_at']);
            $table->dropColumn(['description', 'archived_at']);
        });
    }
};
