<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('clientes', function (Blueprint $table) {
            if (!Schema::hasColumn('clientes', 'razon_social')) {
                $table->string('razon_social', 255)->nullable()->after('nombre');
            }
            if (!Schema::hasColumn('clientes', 'rnc')) {
                $table->string('rnc', 50)->nullable()->after('razon_social');
            }
            if (!Schema::hasColumn('clientes', 'telefono')) {
                $table->string('telefono', 50)->nullable()->after('email');
            }
            if (!Schema::hasColumn('clientes', 'direccion')) {
                $table->string('direccion', 255)->nullable()->after('telefono');
            }
        });
    }

    public function down(): void
    {
        Schema::table('clientes', function (Blueprint $table) {
            $table->dropColumn(['razon_social', 'rnc', 'telefono', 'direccion']);
        });
    }
};
