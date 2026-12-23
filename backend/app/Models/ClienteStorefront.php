<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ClienteStorefront extends Model
{
    protected $fillable = [
        'cliente_id',
        'domain',
        'cf_project_name',
        'template_slug',
        'company_id',
        'api_base',
        'theme',
        'integrations',
        'is_active',
    ];

    protected $casts = [
        'company_id'   => 'integer',
        'theme'        => 'array',
        'integrations' => 'array',
        'is_active'    => 'boolean',
    ];

    public function cliente(): BelongsTo
    {
        return $this->belongsTo(Cliente::class);
    }
}
