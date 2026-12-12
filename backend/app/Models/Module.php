<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Module extends Model
{
    protected $fillable = [
        'slug',
        'nombre',
        'origin_suite_slug',
        'categoria',
        'descripcion',
        'requires',
        'is_addon',
        'is_active',
    ];

    protected $casts = [
        'requires'  => 'array',
        'is_addon'  => 'boolean',
        'is_active' => 'boolean',
    ];

    public function suites(): BelongsToMany
    {
        return $this->belongsToMany(Suite::class, 'suite_module');
    }
}
