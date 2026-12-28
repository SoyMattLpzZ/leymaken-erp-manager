export type SuiteSlug =
  | 'commerce'
  | 'ecommerce'
  | 'construccion'
  | 'agrimensura'
  | 'prestamos'
  | 'gerencia'
  | 'booking'

export interface ModuleItem {
  id: number
  slug: string
  nombre: string
  origin_suite_slug: string | null
  categoria: string
  descripcion: string | null
  requires: string[] | null
  is_addon: boolean
  is_active: boolean
  suites?: { id: number; slug: string; nombre: string }[]
}

export interface ClienteModuleItem extends ModuleItem {
  in_suite: boolean
  enabled: boolean
  is_cross_suite: boolean
}

export interface ClienteModulesResponse {
  cliente_id: number
  suite_slug: string | null
  suite_nombre: string | null
  active_slugs: string[]
  modules: ClienteModuleItem[]
}

export interface Suite {
  id: number
  nombre: string
  slug: SuiteSlug
  color: string        // hex accent color
  badge_class: string  // e.g. 'badge-green'
  descripcion: string
  clientes_count: number
  modules?: Pick<ModuleItem, 'id' | 'slug' | 'nombre' | 'origin_suite_slug' | 'categoria' | 'is_addon'>[]
  demo?: Cliente | null
}

export type ClienteStatus = 'activo' | 'trial' | 'suspendido' | 'config'
export type ClientePlan = 'starter' | 'pro' | 'enterprise'

export interface TenantUserSummary {
  id: number
  name: string | null
  email: string
  role: string
  active: boolean
  is_first_login?: boolean
  status: string | null
  last_login_at: string | null
  updated_at?: string | null
}

export interface Cliente {
  id: number
  nombre: string
  razon_social?: string | null
  rnc?: string | null
  slug: string
  email: string | null
  telefono?: string | null
  direccion?: string | null
  plan: ClientePlan
  status: ClienteStatus
  suite: Suite | null
  suites?: (Pick<Suite, 'id' | 'slug' | 'nombre' | 'color' | 'badge_class'> & { pivot?: { is_primary?: boolean | number; dominio?: string | null; dominio_activo?: boolean | number } })[]
  suite_id: number | null
  db_name: string | null
  api_enabled: boolean
  is_demo?: boolean
  demo_expires_at?: string | null
  demo_email?: string | null
  demo_password?: string | null
  admin_email?: string | null
  admin_temp_password?: string | null
  admin_password_synced?: boolean
  tenant_users?: TenantUserSummary[]
  created_at: string
}

export interface ApiKey {
  id: number
  cliente_id: number
  name: string
  key_prefix: string  // e.g. "lk_live_xxx..."
  scopes: string[]
  last_used_at: string | null
  expires_at: string | null
  is_active: boolean
  created_at: string
}

export interface SuiteOverviewItem {
  id: number
  slug: string
  nombre: string
  color: string
  clientes_count: number
  modules_count: number
  has_demo: boolean
  demo_slug: string | null
}

export interface DashboardSupportTicket {
  id: number
  subject: string
  status: string
  priority: string
  suite_slug: string | null
  cliente_nombre: string | null
  created_at: string
}

export interface DashboardStats {
  total_clientes: number
  clientes_activos: number
  clientes_trial: number
  clientes_config?: number
  clientes_suspendidos?: number
  demos_activas?: number
  clientes_api_enabled?: number
  total_suites?: number
  total_modulos?: number
  total_addons?: number
  suites_overview?: SuiteOverviewItem[]
  by_suite: { suite: string; nombre?: string; count: number; color: string }[]
  by_plan: { plan: string; count: number }[]
  by_status?: Record<string, number>
  support?: {
    total: number
    open: number
    in_progress: number
    resolved: number
    urgent_open: number
    recent: DashboardSupportTicket[]
  }
  recientes: Cliente[]
}

export type ImplementationType =
  | 'zkteco_biometric'
  | 'custom_api'
  | 'webhook'
  | 'erp_sync'
  | 'ecommerce_api'

export type ImplementationAuthType = 'none' | 'bearer' | 'api_key' | 'basic'

export interface ClienteImplementation {
  id: number
  cliente_id: number
  name: string
  type: ImplementationType
  module_slug: string | null
  base_url: string
  health_path: string
  auth_type: ImplementationAuthType
  auth_header: string | null
  auth_token: string | null
  poll_interval_seconds: number
  config: Record<string, unknown> | null
  is_active: boolean
  last_status: 'online' | 'offline' | 'error' | 'unknown'
  last_http_code: number | null
  last_latency_ms: number | null
  last_checked_at: string | null
  last_response_preview: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

export type StorefrontTemplateSlug =
  | 'ecommerce'
  | 'tours-booking'
  | 'real-estate'
  | 'portfolio'
  | 'licorlab'

export interface ClienteStorefront {
  configured: boolean
  id?: number
  cliente_id: number
  domain: string | null
  cf_project_name: string | null
  template_slug: StorefrontTemplateSlug
  company_id: number | null
  api_base: string | null
  theme: {
    name?: string
    primary?: string
    font?: string
    logo_url?: string
  }
  integrations: {
    ga4?: string
    fb_pixel?: string
    tiktok_pixel?: string
    whatsapp_instance?: string
  }
  is_active: boolean
}

export interface CfPagesProject {
  name: string
  url: string | null
  subdomain: string | null
  domains: string[]
  assigned_to: { cliente_id: number; nombre: string } | null
}

export interface AuthUser {
  id: number
  name: string
  email: string
  role: string
}
