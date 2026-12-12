<?php

namespace App\Services;

use App\Models\Cliente;
use App\Models\TenantUser;
use Illuminate\Support\Facades\Hash;

class TenantProvisioner
{
    /**
     * Clients, suites and modules live exclusively in leymaken_erp_manager.
     * Kept for caller compatibility; returns the local Cliente ID.
     */
    public function syncCompany(Cliente $cliente, ?array $enabledModuleSlugs = null): ?int
    {
        return (int) $cliente->id;
    }

    /**
     * Creates or resets a temporary admin user in leymaken_erp_manager.tenant_users
     * so the client can log in immediately and later configure their own users & roles.
     */
    public function provisionTempAdmin(Cliente $cliente, ?string $emailOverride = null, ?string $passwordOverride = null): array
    {
        $adminEmail = strtolower(trim((string) ($emailOverride ?: $cliente->admin_email ?: $cliente->email ?: ('admin@' . $cliente->slug . '.leymaken.com'))));
        $cleanSlug  = preg_replace('/[^a-zA-Z0-9]/', '', $cliente->slug) ?: 'Erp';
        $tempPass   = $passwordOverride ?: ('Admin' . ucfirst(substr($cleanSlug, 0, 5)) . '!' . random_int(100, 999));

        $cliente->update([
            'admin_email'         => $adminEmail,
            'admin_temp_password' => $tempPass,
        ]);

        TenantUser::updateOrCreate(
            [
                'company_id' => $cliente->id,
                'email'      => $adminEmail,
            ],
            [
                'name'           => 'Admin ' . $cliente->nombre,
                'first_name'     => 'Admin',
                'last_name'      => $cliente->nombre,
                'username'       => 'admin',
                'password'       => Hash::make($tempPass),
                'role'           => 'admin',
                'status'         => 'active',
                'active'         => true,
                'is_first_login' => true,
            ]
        );

        return [
            'email'      => $adminEmail,
            'password'   => $tempPass,
            'company_id' => (int) $cliente->id,
        ];
    }
}
