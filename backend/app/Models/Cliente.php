<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Cliente extends Model
{
    protected $fillable = [
        'nombre', 'razon_social', 'rnc', 'slug', 'email', 'telefono', 'direccion', 'plan', 'status',
        'suite_id', 'db_name', 'api_enabled',
        'is_demo', 'demo_expires_at', 'demo_email', 'demo_password',
        'admin_email', 'admin_temp_password',
    ];

    protected $casts = [
        'api_enabled'     => 'boolean',
        'is_demo'         => 'boolean',
        'demo_expires_at' => 'datetime',
    ];

    public function suite(): BelongsTo
    {
        return $this->belongsTo(Suite::class);
    }

    public function suites(): BelongsToMany
    {
        return $this->belongsToMany(Suite::class, 'cliente_suite')
            ->withPivot(['is_primary', 'dominio', 'dominio_activo'])
            ->withTimestamps();
    }

    public function apiKeys(): HasMany
    {
        return $this->hasMany(ApiKey::class);
    }

    public function moduleOverrides(): BelongsToMany
    {
        return $this->belongsToMany(Module::class, 'cliente_module')
            ->withPivot(['enabled', 'is_addon'])
            ->withTimestamps();
    }

    public function tenantUsers(): HasMany
    {
        return $this->hasMany(TenantUser::class, 'company_id');
    }

    public function storefront(): HasOne
    {
        return $this->hasOne(ClienteStorefront::class);
    }
}
