<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // Falso mientras Cloudflare prepara el certificado: hasta entonces los botones usan la dirección de siempre.
    public function up(): void
    {
        if (! Schema::hasColumn('cliente_suite', 'dominio_activo')) {
            Schema::table('cliente_suite', function (Blueprint $table) {
                $table->boolean('dominio_activo')->default(true);
            });
        }
    }

    public function down(): void
    {
        Schema::table('cliente_suite', function (Blueprint $table) {
            $table->dropColumn('dominio_activo');
        });
    }
};
