<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('tenant_users')) {
            return;
        }

        Schema::create('tenant_users', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('clientes')->cascadeOnDelete();
            $table->string('name', 150);
            $table->string('first_name', 100)->nullable();
            $table->string('last_name', 100)->nullable();
            $table->string('username', 80)->nullable();
            $table->string('email', 190);
            $table->string('password');
            $table->string('role', 50)->default('admin');
            $table->json('permissions')->nullable();
            $table->string('phone', 40)->nullable();
            $table->string('document_id', 50)->nullable();
            $table->string('status', 30)->default('active');
            $table->boolean('active')->default(true);
            $table->boolean('is_first_login')->default(true);
            $table->timestamp('email_verified_at')->nullable();
            $table->timestamp('last_login_at')->nullable();
            $table->rememberToken();
            $table->timestamps();

            $table->unique(['company_id', 'email']);
            $table->index(['company_id', 'role']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tenant_users');
    }
};
