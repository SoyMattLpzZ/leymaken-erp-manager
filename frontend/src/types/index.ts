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

export interface Cliente {
  id: number
  nombre: string
  slug: string
  email: string | null
  plan: ClientePlan
  status: ClienteStatus
  suite: Suite | null
  suite_id: number | null
  db_name: string | null
  api_enabled: boolean
  is_demo?: boolean
  demo_expires_at?: string | null
  demo_email?: string | null
  demo_password?: string | null
  admin_email?: string | null
  admin_temp_password?: string | null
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

export interface DashboardStats {
  total_clientes: number
  clientes_activos: number
  clientes_trial: number
  clientes_api_enabled?: number
  by_suite: { suite: string; count: number; color: string }[]
  by_plan: { plan: string; count: number }[]
  recientes: Cliente[]
}

export interface AuthUser {
  id: number
  name: string
  email: string
  role: string
}
