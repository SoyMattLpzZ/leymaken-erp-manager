<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Suite extends Model
{
    public $timestamps = false;

    protected $fillable = ['nombre', 'slug', 'color', 'badge_class', 'descripcion'];

    public function clientes(): HasMany
    {
        return $this->hasMany(Cliente::class);
    }

    public function modules(): BelongsToMany
    {
        return $this->belongsToMany(Module::class, 'suite_module');
    }

    public function demo(): HasOne
    {
        return $this->hasOne(Cliente::class)->where('is_demo', true)->latestOfMany();
    }
}
