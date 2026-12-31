<?php

namespace App\Services;

use App\Models\Cliente;
use App\Models\TenantUser;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;

class TenantProvisioner
{
    // ERP suite slugs that map 1:1 to saas_companies.active_suites values
    private const ERP_SUITES = [
        'commerce', 'construction', 'agrimensura', 'prestamos',
        'tour', 'gerencia', 'booking', 'licorlab',
    ];

    // erp-manager status → ERP saas_companies status
    private const STATUS_MAP = [
        'trial'      => 'trial',
        'activo'     => 'active',
        'config'     => 'trial',
        'suspendido' => 'suspended',
    ];

    /**
     * Upserts the company in leymaken_hub.saas_companies so the ERP API
     * can resolve the tenant by subdomain.
     * Returns the leymaken_hub company ID, or null on failure.
     */
    public function syncCompany(Cliente $cliente, ?array $enabledModuleSlugs = null): ?int
    {
        try {
            $hub = DB::connection('hub');

            $allSuites = $cliente->suites->pluck('slug')->merge(
                $cliente->suite ? [$cliente->suite->slug] : []
            )->unique()->filter(fn ($s) => in_array($s, self::ERP_SUITES))->values()->all();

            $erpStatus    = self::STATUS_MAP[$cliente->status] ?? 'trial';
            $activeSuites = json_encode(array_values($allSuites));

            // leymaken_hub.saas_companies uses 'subdomain', not 'slug'
            $existing = $hub->table('saas_companies')->where('subdomain', $cliente->slug)->first();

            if ($existing) {
                $hub->table('saas_companies')->where('id', $existing->id)->update([
                    'name'          => $cliente->nombre,
                    'active_suites' => $activeSuites,
                    'status'        => $erpStatus,
                    'contact_email' => $cliente->email,
                    'updated_at'    => now(),
                ]);
                return (int) $existing->id;
            }

            $trialEndsAt = $erpStatus === 'trial' ? now()->addDays(30)->toDateString() : null;

            $id = $hub->table('saas_companies')->insertGetId([
                'name'          => $cliente->nombre,
                'subdomain'     => $cliente->slug,
                'active_suites' => $activeSuites,
                'status'        => $erpStatus,
                'trial_ends_at' => $trialEndsAt,
                'contact_email' => $cliente->email,
                'users_count'   => 0,
                'created_at'    => now(),
                'updated_at'    => now(),
            ]);

            return (int) $id;
        } catch (\Throwable $e) {
            Log::error('TenantProvisioner::syncCompany failed', [
                'cliente_id' => $cliente->id,
                'slug'       => $cliente->slug,
                'error'      => $e->getMessage(),
            ]);
            return null;
        }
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
     * Creates or resets the admin user in:
     *  1. leymaken_erp_manager.tenant_users  (local tracking)
     *  2. leymaken_hub.saas_companies         (ERP tenant registry)
     *  3. leymaken_hub.company_users          (ERP login)
     *
     * Also ensures the company exists in leymaken_hub.saas_companies first.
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

        // 1 — local tenant_users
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

        // 2 & 3 — sync company + user in leymaken_hub
        $cliente->loadMissing(['suite', 'suites']);
        $hubCompanyId = $this->syncCompany($cliente);

        if ($hubCompanyId) {
            try {
                $hub = DB::connection('hub');
                $hub->table('company_users')->updateOrInsert(
                    ['company_id' => $hubCompanyId, 'email' => $adminEmail],
                    [
                        'name'       => $existingPrimary?->name ?: ('Admin ' . $cliente->nombre),
                        'password'   => Hash::make($tempPass),
                        'role'       => 'admin',
                        'active'     => true,
                        'updated_at' => now(),
                        'created_at' => now(),
                    ]
                );

                // Keep users_count in sync
                $count = $hub->table('company_users')->where('company_id', $hubCompanyId)->count();
                $hub->table('saas_companies')->where('id', $hubCompanyId)->update(['users_count' => $count]);
            } catch (\Throwable $e) {
                Log::error('TenantProvisioner::provisionTempAdmin hub sync failed', [
                    'cliente_id'     => $cliente->id,
                    'hub_company_id' => $hubCompanyId,
                    'error'          => $e->getMessage(),
                ]);
            }
        }

        return [
            'email'      => $adminEmail,
            'password'   => $tempPass,
            'company_id' => (int) $cliente->id,
        ];
    }
}
