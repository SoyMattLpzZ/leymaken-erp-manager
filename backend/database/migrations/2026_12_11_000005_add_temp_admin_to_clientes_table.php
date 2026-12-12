<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('clientes', function (Blueprint $table) {
            if (!Schema::hasColumn('clientes', 'admin_email')) {
                $table->string('admin_email', 150)->nullable()->after('demo_password');
            }
            if (!Schema::hasColumn('clientes', 'admin_temp_password')) {
                $table->string('admin_temp_password', 100)->nullable()->after('admin_email');
            }
        });
    }

    public function down(): void
    {
        Schema::table('clientes', function (Blueprint $table) {
            $table->dropColumn(['admin_email', 'admin_temp_password']);
        });
    }
};
