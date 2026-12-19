<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('cliente_suite')) {
            Schema::create('cliente_suite', function (Blueprint $table) {
                $table->foreignId('cliente_id')->constrained('clientes')->cascadeOnDelete();
                $table->foreignId('suite_id')->constrained('suites')->cascadeOnDelete();
                $table->boolean('is_primary')->default(false);
                $table->timestamps();
                $table->primary(['cliente_id', 'suite_id']);
            });
        }

        // Backfill existing clientes.suite_id into cliente_suite as primary
        $now = now();
        $clientes = DB::table('clientes')->whereNotNull('suite_id')->get(['id', 'suite_id']);
        foreach ($clientes as $c) {
            DB::table('cliente_suite')->insertOrIgnore([
                'cliente_id' => $c->id,
                'suite_id'   => $c->suite_id,
                'is_primary' => true,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('cliente_suite');
    }
};
