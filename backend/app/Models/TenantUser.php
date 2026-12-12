<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TenantUser extends Model
{
    protected $table = 'tenant_users';

    protected $fillable = [
        'company_id', 'name', 'first_name', 'last_name', 'username',
        'email', 'password', 'role', 'permissions', 'phone', 'document_id',
        'status', 'active', 'is_first_login', 'email_verified_at', 'last_login_at',
    ];

    protected $hidden = ['password', 'remember_token'];

    protected $casts = [
        'permissions'       => 'array',
        'active'            => 'boolean',
        'is_first_login'    => 'boolean',
        'email_verified_at' => 'datetime',
        'last_login_at'     => 'datetime',
    ];

    public function cliente(): BelongsTo
    {
        return $this->belongsTo(Cliente::class, 'company_id');
    }
}
