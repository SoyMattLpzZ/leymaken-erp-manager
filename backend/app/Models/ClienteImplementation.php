<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ClienteImplementation extends Model
{
    protected $table = 'cliente_implementations';

    protected $fillable = [
        'cliente_id',
        'name',
        'type',
        'module_slug',
        'base_url',
        'health_path',
        'auth_type',
        'auth_header',
        'auth_token',
        'poll_interval_seconds',
        'config',
        'is_active',
        'last_status',
        'last_http_code',
        'last_latency_ms',
        'last_checked_at',
        'last_response_preview',
        'notes',
    ];

    protected $casts = [
        'config'                => 'array',
        'is_active'             => 'boolean',
        'poll_interval_seconds' => 'integer',
        'last_http_code'        => 'integer',
        'last_latency_ms'       => 'integer',
        'last_checked_at'       => 'datetime',
    ];

    public function cliente(): BelongsTo
    {
        return $this->belongsTo(Cliente::class);
    }
}
