<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cliente_storefronts', function (Blueprint $table) {
            $table->string('cf_project_name', 120)->nullable()->unique()->after('is_active');
        });
    }

    public function down(): void
    {
        Schema::table('cliente_storefronts', function (Blueprint $table) {
            $table->dropUnique(['cf_project_name']);
            $table->dropColumn('cf_project_name');
        });
    }
};
