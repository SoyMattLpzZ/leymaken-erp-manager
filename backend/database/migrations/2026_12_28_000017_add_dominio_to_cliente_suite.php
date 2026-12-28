<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // Dirección propia del cliente para cada sistema (p. ej. gerencia.licorlab.com). Vacío = la de siempre.
    public function up(): void
    {
        if (! Schema::hasColumn('cliente_suite', 'dominio')) {
            Schema::table('cliente_suite', function (Blueprint $table) {
                $table->string('dominio', 190)->nullable()->unique();
            });
        }
    }

    public function down(): void
    {
        Schema::table('cliente_suite', function (Blueprint $table) {
            $table->dropUnique(['dominio']);
            $table->dropColumn('dominio');
        });
    }
};
