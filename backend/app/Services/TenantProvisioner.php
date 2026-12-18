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
     * Syncs cliente admin_email/demo_email with the live primary user in tenant_users
     * and reports whether the stored temp password still matches the user's real hash.
     */
    public function attachLiveTenantAccess(Cliente $cliente): Cliente
    {
        $users = TenantUser::where('company_id', $cliente->id)
            ->orderByRaw("CASE WHEN role = 'admin' THEN 0 ELSE 1 END")
            ->orderBy('id')
            ->get();

        $primary = $users->firstWhere('email', $cliente->admin_email)
            ?? $users->firstWhere('active', true)
            ?? $users->first();

        $passwordSynced = true;
        if ($primary) {
            $updates = [];
            if ($primary->email && $primary->email !== $cliente->admin_email) {
                $updates['admin_email'] = $primary->email;
                if ($cliente->is_demo) {
                    $updates['demo_email'] = $primary->email;
                }
            }
            if (! empty($updates)) {
                $cliente->update($updates);
            }

            $storedPass = $cliente->is_demo
                ? ($cliente->demo_password ?: $cliente->admin_temp_password)
                : $cliente->admin_temp_password;

            $passwordSynced = $storedPass
                ? Hash::check($storedPass, $primary->password)
                : false;
        } else {
            $passwordSynced = false;
        }

        $cliente->setAttribute('admin_password_synced', $passwordSynced);
        $cliente->setAttribute('tenant_users', $users->map(fn ($u) => [
            'id'            => $u->id,
            'name'          => $u->name,
            'email'         => $u->email,
            'role'          => $u->role,
            'active'        => (bool) $u->active,
            'status'        => $u->status,
            'last_login_at' => $u->last_login_at,
            'updated_at'    => $u->updated_at,
        ])->values());

        return $cliente;
    }

    /**
     * Creates or resets a temporary admin user in leymaken_erp_manager.tenant_users
     * so the client can log in immediately and later configure their own users & roles.
     */
    public function provisionTempAdmin(Cliente $cliente, ?string $emailOverride = null, ?string $passwordOverride = null): array
    {
        $existingPrimary = TenantUser::where('company_id', $cliente->id)
            ->orderByRaw("CASE WHEN role = 'admin' THEN 0 ELSE 1 END")
            ->orderBy('id')
            ->first();

        $adminEmail = strtolower(trim((string) (
            $emailOverride
            ?: $existingPrimary?->email
            ?: $cliente->admin_email
            ?: $cliente->email
            ?: ('admin@' . $cliente->slug . '.leymaken.com')
        )));
        $cleanSlug  = preg_replace('/[^a-zA-Z0-9]/', '', $cliente->slug) ?: 'Erp';
        $tempPass   = $passwordOverride ?: ('Admin' . ucfirst(substr($cleanSlug, 0, 5)) . '!' . random_int(100, 999));

        $updates = [
            'admin_email'         => $adminEmail,
            'admin_temp_password' => $tempPass,
        ];
        if ($cliente->is_demo) {
            $updates['demo_email']    = $adminEmail;
            $updates['demo_password'] = $tempPass;
        }
        $cliente->update($updates);

        TenantUser::updateOrCreate(
            [
                'company_id' => $cliente->id,
                'email'      => $adminEmail,
            ],
            [
                'name'           => $existingPrimary?->name ?: ('Admin ' . $cliente->nombre),
                'first_name'     => $existingPrimary?->first_name ?: 'Admin',
                'last_name'      => $existingPrimary?->last_name ?: $cliente->nombre,
                'username'       => $existingPrimary?->username ?: 'admin',
                'password'       => Hash::make($tempPass),
                'role'           => 'admin',
                'status'         => 'active',
                'active'         => true,
                'is_first_login' => ! $cliente->is_demo,
            ]
        );

        return [
            'email'      => $adminEmail,
            'password'   => $tempPass,
            'company_id' => (int) $cliente->id,
        ];
    }
}
