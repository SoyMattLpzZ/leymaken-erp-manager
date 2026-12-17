<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('cliente_implementations')) {
            return;
        }

        Schema::create('cliente_implementations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('cliente_id')->constrained('clientes')->cascadeOnDelete();
            $table->string('name', 160);
            $table->string('type', 40)->default('custom_api')->index();
            $table->string('module_slug', 80)->nullable()->index();
            $table->string('base_url', 500);
            $table->string('health_path', 200)->default('/');
            $table->string('auth_type', 20)->default('none');
            $table->string('auth_header', 80)->nullable();
            $table->text('auth_token')->nullable();
            $table->unsignedInteger('poll_interval_seconds')->default(60);
            $table->json('config')->nullable();
            $table->boolean('is_active')->default(true);
            $table->string('last_status', 20)->default('unknown');
            $table->unsignedSmallInteger('last_http_code')->nullable();
            $table->unsignedInteger('last_latency_ms')->nullable();
            $table->timestamp('last_checked_at')->nullable();
            $table->text('last_response_preview')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cliente_implementations');
    }
};
