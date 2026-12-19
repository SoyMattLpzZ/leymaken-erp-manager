import { useState, useEffect } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Database, Key, Copy, RefreshCw, Eye, EyeOff, Loader2, Plus, Trash2, AlertCircle, Pencil, ShieldCheck, CheckCircle, ExternalLink } from 'lucide-react'
import api from '@/api/client'
import type { Cliente, ApiKey, ClienteStatus, ClientePlan, Suite, ClienteModuleItem } from '@/types'
import { getPortalHost, getPortalUrl } from '@/utils/portal'
import TabImplementaciones from '@/components/TabImplementaciones'
import TabStorefront from '@/components/TabStorefront'

type Tab = 'general' | 'database' | 'modulos' | 'storefront' | 'implementaciones' | 'actividad'

const STATUS_BADGE: Record<ClienteStatus, string> = {
  activo:     'badge-green',
  trial:      'badge-amber',
  config:     'badge-blue',
  suspendido: 'badge-red',
}

export default function ClienteDetail() {
  const { id }                      = useParams<{ id: string }>()
  const [searchParams]              = useSearchParams()
  const navigate                    = useNavigate()
  const initialEdit                 = searchParams.get('edit') === '1'
  const [tab, setTab]               = useState<Tab>('general')
  const [cliente, setCliente]       = useState<Cliente | null>(null)
  const [suites, setSuites]         = useState<Suite[]>([])
  const [apiKeys, setApiKeys]       = useState<ApiKey[]>([])
  const [loading, setLoading]       = useState(true)
  const [notFound, setNotFound]     = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [toggling, setToggling]     = useState(false)
  const [generating, setGenerating] = useState(false)
  const [deleting, setDeleting]     = useState(false)
  const [newKey, setNewKey]         = useState<string | null>(null)
  const [showKey, setShowKey]       = useState(false)

  useEffect(() => {
    if (!id || !/^\d+$/.test(id)) { setNotFound(true); setLoading(false); return }
    Promise.all([api.get(`/clientes/${id}`), api.get(`/clientes/${id}/api-keys`), api.get('/suites')])
      .then(([c, k, s]) => { setCliente(c.data); setApiKeys(k.data); setSuites(s.data) })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false))
  }, [id])

  const toggleApi = async () => {
    if (!cliente) return
    setToggling(true)
    setActionError(null)
    try {
      const { data } = await api.patch(`/clientes/${id}`, { api_enabled: !cliente.api_enabled })
      setCliente(data)
    } catch {
      setActionError('No se pudo actualizar el estado de la API.')
    } finally { setToggling(false) }
  }

  const generateKey = async () => {
    setGenerating(true)
    setActionError(null)
    try {
      const { data } = await api.post(`/clientes/${id}/api-keys`, { name: 'Default', scopes: ['catalog', 'orders', 'clients'] })
      setApiKeys((prev) => [data.api_key, ...prev])
      setNewKey(data.plain_key)
      setShowKey(true)
    } catch {
      setActionError('No se pudo generar la API key.')
    } finally { setGenerating(false) }
  }

  const revokeKey = async (keyId: number) => {
    setActionError(null)
    try {
      await api.delete(`/clientes/${id}/api-keys/${keyId}`)
      setApiKeys((prev) => prev.filter((k) => k.id !== keyId))
    } catch {
      setActionError('No se pudo revocar la API key.')
    }
  }

  const deleteCliente = async () => {
    if (!cliente) return
    if (!window.confirm(`¿Eliminar "${cliente.nombre}"? Esta acción no se puede deshacer.`)) return
    setDeleting(true)
    setActionError(null)
    try {
      await api.delete(`/clientes/${id}`)
      navigate('/clientes')
    } catch {
      setActionError('No se pudo eliminar la empresa.')
      setDeleting(false)
    }
  }

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 80 }}>
      <Loader2 size={22} style={{ animation: 'spin 1s linear infinite', color: 'var(--text-3)' }} />
    </div>
  )

  if (notFound || !cliente) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 80, gap: 12 }}>
      <AlertCircle size={28} strokeWidth={1.5} style={{ color: 'var(--text-3)' }} />
      <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-1)' }}>Empresa no encontrada</div>
      <button className="btn-ghost" onClick={() => navigate('/clientes')}>
        <ArrowLeft size={12} strokeWidth={1.75} /> Volver a clientes
      </button>
    </div>
  )

  const TABS: { id: Tab; label: string }[] = [
    { id: 'general',          label: 'General' },
    { id: 'database',         label: 'Base de datos' },
    { id: 'modulos',          label: 'Módulos' },
    { id: 'storefront',       label: 'Sitio Web' },
    { id: 'implementaciones', label: 'Implementaciones' },
    { id: 'actividad',        label: 'Actividad' },
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22, maxWidth: 820 }}>

      {/* Back + title */}
      <div>
        <button
          onClick={() => navigate(-1)}
          style={{ display: 'flex', alignItems: 'center', gap: 5, background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-3)', fontSize: 12, padding: 0, marginBottom: 12 }}
        >
          <ArrowLeft size={13} strokeWidth={1.75} /> Volver
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 42, height: 42, borderRadius: '50%',
            background: 'var(--surface)', border: '1px solid var(--border)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 14, fontWeight: 700, color: 'var(--text-2)',
          }}>
            {cliente.nombre.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-1)', margin: 0, letterSpacing: '-0.5px' }}>
              {cliente.nombre}
            </h1>
            <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 3 }}>
              {(cliente.suites && cliente.suites.length > 0)
                ? cliente.suites.map((s) => `${getPortalHost(cliente.slug, s.slug)} (${s.nombre})`).join(' · ')
                : `${getPortalHost(cliente.slug, cliente.suite?.slug)} · ${cliente.suite?.nombre ?? 'Sin suite'}`}
            </div>
          </div>
          <span className={`badge ${STATUS_BADGE[cliente.status] ?? 'badge-gray'}`} style={{ marginLeft: 'auto' }}>
            {cliente.status}
          </span>
        </div>
      </div>

      {actionError && (
        <div style={{ background: 'rgba(255,69,58,0.08)', border: '1px solid rgba(255,69,58,0.2)', borderRadius: 10, padding: '10px 14px', fontSize: 12, color: '#ff453a' }}>
          {actionError}
        </div>
      )}

      {/* Tabs */}
      <div className="table-scroll" style={{ borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', gap: 1, paddingBottom: 0, minWidth: 'max-content' }}>
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              style={{
                padding: '8px 16px',
                background: 'transparent', border: 'none', cursor: 'pointer',
                fontSize: 13, fontWeight: tab === t.id ? 600 : 400,
                color: tab === t.id ? 'var(--text-1)' : 'var(--text-3)',
                borderBottom: `2px solid ${tab === t.id ? 'var(--accent)' : 'transparent'}`,
                marginBottom: -1,
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      {tab === 'general' && (
        <TabGeneral
          cliente={cliente}
          suites={suites}
          deleting={deleting}
          initialEditing={initialEdit}
          onUpdated={setCliente}
          onDelete={deleteCliente}
        />
      )}
      {tab === 'database' && (
        <TabDatabase
          cliente={cliente}
          apiKeys={apiKeys}
          newKey={newKey}
          showKey={showKey}
          toggling={toggling}
          generating={generating}
          onToggleApi={toggleApi}
          onGenerateKey={generateKey}
          onRevokeKey={revokeKey}
          onToggleShow={() => setShowKey(!showKey)}
        />
      )}
      {tab === 'modulos' && (
        <TabModulos
          clienteId={cliente.id}
          suites={cliente.suites && cliente.suites.length > 0 ? cliente.suites : (cliente.suite ? [cliente.suite] : [])}
          primarySuiteId={cliente.suite_id}
        />
      )}
      {tab === 'storefront' && <TabStorefront clienteId={cliente.id} clienteNombre={cliente.nombre} />}
      {tab === 'implementaciones' && <TabImplementaciones clienteId={cliente.id} clienteNombre={cliente.nombre} />}
      {tab === 'actividad' && <TabActividad clienteId={parseInt(id!)} />}

    </div>
  )
}

function TabGeneral({ cliente, suites, deleting, initialEditing = false, onUpdated, onDelete }: {
  cliente: Cliente
  suites: Suite[]
  deleting: boolean
  initialEditing?: boolean
  onUpdated: (c: Cliente) => void
  onDelete: () => void
}) {
  const [editing, setEditing]     = useState(initialEditing)
  const [saving, setSaving]       = useState(false)
  const [resetting, setResetting] = useState(false)
  const [copied, setCopied]       = useState(false)
  const [error, setError]         = useState<string | null>(null)

  const handleResetAdmin = async () => {
    setResetting(true)
    setError(null)
    try {
      const { data } = await api.post(`/clientes/${cliente.id}/reset-admin`)
      onUpdated(data)
    } catch {
      setError('No se pudo generar/resetear el admin temporal.')
    } finally {
      setResetting(false)
    }
  }
  const initialSuiteIds = (cliente.suites && cliente.suites.length > 0)
    ? cliente.suites.map((s) => s.id)
    : (cliente.suite_id ? [cliente.suite_id] : [])

  const [form, setForm] = useState({
    nombre:       cliente.nombre,
    slug:         cliente.slug,
    razon_social: cliente.razon_social ?? '',
    rnc:          cliente.rnc ?? '',
    email:        cliente.email ?? '',
    telefono:     cliente.telefono ?? '',
    direccion:    cliente.direccion ?? '',
    plan:         cliente.plan as ClientePlan,
    status:       cliente.status as ClienteStatus,
    suite_ids:    initialSuiteIds,
  })

  const startEdit = () => {
    const ids = (cliente.suites && cliente.suites.length > 0)
      ? cliente.suites.map((s) => s.id)
      : (cliente.suite_id ? [cliente.suite_id] : [])
    setForm({
      nombre:       cliente.nombre,
      slug:         cliente.slug,
      razon_social: cliente.razon_social ?? '',
      rnc:          cliente.rnc ?? '',
      email:        cliente.email ?? '',
      telefono:     cliente.telefono ?? '',
      direccion:    cliente.direccion ?? '',
      plan:         cliente.plan,
      status:       cliente.status,
      suite_ids:    ids,
    })
    setError(null)
    setEditing(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const { data } = await api.patch(`/clientes/${cliente.id}`, {
        nombre:       form.nombre,
        slug:         form.slug,
        razon_social: form.razon_social || null,
        rnc:          form.rnc || null,
        email:        form.email || null,
        telefono:     form.telefono || null,
        direccion:    form.direccion || null,
        plan:         form.plan,
        status:       form.status,
        suite_id:     form.suite_ids[0] ?? null,
        suite_ids:    form.suite_ids,
      })
      onUpdated(data)
      setEditing(false)
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg ?? 'No se pudieron guardar los cambios.')
    } finally {
      setSaving(false)
    }
  }

  if (editing) {
    return (
      <form onSubmit={handleSave} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="two-col-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <label htmlFor="ed-nombre" style={{ fontSize: 10, fontWeight: 600, letterSpacing: 0.4, textTransform: 'uppercase', color: 'var(--text-2)' }}>Nombre de marca</label>
            <input id="ed-nombre" className="input" value={form.nombre} onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))} required />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <label htmlFor="ed-slug" style={{ fontSize: 10, fontWeight: 600, letterSpacing: 0.4, textTransform: 'uppercase', color: 'var(--text-2)' }}>Slug / Subdominio</label>
            <input
              id="ed-slug"
              className="input"
              value={form.slug}
              onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') }))}
              pattern="[a-z0-9-]+"
              title="Solo letras minúsculas, números y guiones"
              required
            />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <label htmlFor="ed-razon" style={{ fontSize: 10, fontWeight: 600, letterSpacing: 0.4, textTransform: 'uppercase', color: 'var(--text-2)' }}>Nombre comercial / Razón social</label>
            <input id="ed-razon" className="input" placeholder="Ej: LicorLab S.R.L." value={form.razon_social} onChange={(e) => setForm((f) => ({ ...f, razon_social: e.target.value }))} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <label htmlFor="ed-rnc" style={{ fontSize: 10, fontWeight: 600, letterSpacing: 0.4, textTransform: 'uppercase', color: 'var(--text-2)' }}>RNC / ID Fiscal</label>
            <input id="ed-rnc" className="input" placeholder="Ej: 131-12345-6" value={form.rnc} onChange={(e) => setForm((f) => ({ ...f, rnc: e.target.value }))} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <label htmlFor="ed-email" style={{ fontSize: 10, fontWeight: 600, letterSpacing: 0.4, textTransform: 'uppercase', color: 'var(--text-2)' }}>Email</label>
            <input id="ed-email" type="email" className="input" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <label htmlFor="ed-telefono" style={{ fontSize: 10, fontWeight: 600, letterSpacing: 0.4, textTransform: 'uppercase', color: 'var(--text-2)' }}>Teléfono</label>
            <input id="ed-telefono" className="input" placeholder="809-000-0000" value={form.telefono} onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <label htmlFor="ed-direccion" style={{ fontSize: 10, fontWeight: 600, letterSpacing: 0.4, textTransform: 'uppercase', color: 'var(--text-2)' }}>Dirección</label>
            <input id="ed-direccion" className="input" placeholder="Santo Domingo, RD" value={form.direccion} onChange={(e) => setForm((f) => ({ ...f, direccion: e.target.value }))} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5, gridColumn: '1 / -1' }}>
            <label style={{ fontSize: 10, fontWeight: 600, letterSpacing: 0.4, textTransform: 'uppercase', color: 'var(--text-2)' }}>Suites asignadas (puedes elegir varias)</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {suites.map((s) => {
                const selected = form.suite_ids.includes(s.id)
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        suite_ids: selected
                          ? f.suite_ids.filter((id) => id !== s.id)
                          : [...f.suite_ids, s.id],
                      }))
                    }
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 6,
                      padding: '5px 10px', borderRadius: 99, fontSize: 12, fontWeight: 500,
                      cursor: 'pointer',
                      border: `1px solid ${selected ? (s.color || 'var(--accent)') : 'var(--border-2)'}`,
                      background: selected ? 'rgba(34,197,94,0.14)' : 'transparent',
                      color: selected ? 'var(--text-1)' : 'var(--text-3)',
                    }}
                  >
                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: selected ? (s.color || '#22c55e') : 'var(--text-3)' }} />
                    {s.nombre}
                  </button>
                )
              })}
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <label htmlFor="ed-plan" style={{ fontSize: 10, fontWeight: 600, letterSpacing: 0.4, textTransform: 'uppercase', color: 'var(--text-2)' }}>Plan</label>
            <select id="ed-plan" className="input" value={form.plan} onChange={(e) => setForm((f) => ({ ...f, plan: e.target.value as ClientePlan }))}>
              <option value="starter">Starter</option>
              <option value="pro">Pro</option>
              <option value="enterprise">Enterprise</option>
            </select>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <label htmlFor="ed-status" style={{ fontSize: 10, fontWeight: 600, letterSpacing: 0.4, textTransform: 'uppercase', color: 'var(--text-2)' }}>Estado</label>
            <select id="ed-status" className="input" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as ClienteStatus }))}>
              <option value="activo">Activo</option>
              <option value="trial">Trial</option>
              <option value="config">Config</option>
              <option value="suspendido">Suspendido</option>
            </select>
          </div>
        </div>
        {error && (
          <div style={{ background: 'rgba(255,69,58,0.08)', border: '1px solid rgba(255,69,58,0.2)', borderRadius: 9, padding: '9px 12px', fontSize: 12, color: '#ff453a' }}>
            {error}
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="btn-ghost" onClick={() => setEditing(false)}>Cancelar</button>
          <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Guardando...' : 'Guardar cambios'}</button>
        </div>
      </form>
    )
  }

  const fields = [
    { label: 'Nombre de marca', value: cliente.nombre },
    { label: 'Nombre comercial / Razón social', value: cliente.razon_social || '— (pendiente en suite)' },
    { label: 'RNC / ID Fiscal', value: cliente.rnc || '— (pendiente en suite)' },
    { label: 'Slug', value: cliente.slug },
    { label: 'Email', value: cliente.email ?? '—' },
    { label: 'Teléfono', value: cliente.telefono || '—' },
    { label: 'Dirección', value: cliente.direccion || '—' },
    { label: 'Suites', value: (cliente.suites && cliente.suites.length > 0) ? cliente.suites.map((s) => s.nombre).join(' + ') : (cliente.suite?.nombre ?? 'Sin asignar') },
    { label: 'Plan', value: cliente.plan },
    { label: 'Estado', value: cliente.status },
    { label: 'Creado', value: new Date(cliente.created_at).toLocaleDateString('es-DO') },
  ]
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="card two-col-grid">
        {fields.map(({ label, value }) => (
          <div key={label}>
            <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: 0.4, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 4 }}>
              {label}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-1)', fontWeight: 500 }}>{value}</div>
          </div>
        ))}
      </div>

      {/* Temporary admin onboarding access */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <ShieldCheck size={15} style={{ color: '#34d399' }} />
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)' }}>Acceso Admin Temporal</span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {cliente.admin_email && cliente.admin_temp_password && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  const assigned = (cliente.suites && cliente.suites.length > 0)
                    ? cliente.suites
                    : (cliente.suite ? [cliente.suite] : [])
                  const portalsText = assigned.length > 1
                    ? assigned.map((s) => `Portal ${s.nombre}: ${getPortalUrl(cliente.slug, s.slug)}`).join('\n')
                    : `Portal: ${getPortalUrl(cliente.slug, cliente.suite?.slug)}`
                  navigator.clipboard.writeText(
                    `Acceso ERP — ${cliente.nombre}\n${portalsText}\nUsuario admin: ${cliente.admin_email}\nClave temporal: ${cliente.admin_temp_password}`
                  )
                  setCopied(true)
                  setTimeout(() => setCopied(false), 2000)
                }}
              >
                {copied ? <><CheckCircle size={11} style={{ color: '#22c55e' }} /> Copiado</> : <><Copy size={11} /> Copiar acceso</>}
              </button>
            )}
            {((cliente.suites && cliente.suites.length > 0)
              ? cliente.suites
              : (cliente.suite ? [cliente.suite] : [{ id: 0, slug: '', nombre: 'portal', color: '' }])
            ).map((s) => (
              <a
                key={s.id || s.slug}
                href={getPortalUrl(cliente.slug, s.slug || undefined)}
                target="_blank"
                rel="noreferrer"
                className="btn-ghost"
                style={{ color: 'var(--accent)', borderColor: 'rgba(5,150,105,0.35)' }}
              >
                <ExternalLink size={11} /> Abrir {s.nombre}
              </a>
            ))}
            <button type="button" className="btn-secondary" onClick={handleResetAdmin} disabled={resetting}>
              <RefreshCw size={11} style={resetting ? { animation: 'spin 1s linear infinite' } : undefined} />
              {cliente.admin_email ? 'Resetear clave' : 'Crear admin temporal'}
            </button>
          </div>
        </div>
        {cliente.admin_email ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 24px', fontSize: 12, fontFamily: 'monospace', color: 'var(--text-2)', alignItems: 'center' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                Email: <span style={{ color: 'var(--text-1)', fontWeight: 600 }}>{cliente.admin_email}</span>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ padding: '2px 6px', fontSize: 10.5 }}
                  onClick={() => navigator.clipboard.writeText(cliente.admin_email!)}
                  title="Copiar email"
                >
                  <Copy size={10} />
                </button>
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                Clave:
                {cliente.admin_password_synced === false ? (
                  <span className="badge badge-amber" style={{ fontSize: 10.5, fontFamily: 'inherit' }}>
                    Cambiada por el usuario (usa Resetear clave)
                  </span>
                ) : (
                  <>
                    <span style={{ color: 'var(--text-1)', fontWeight: 600 }}>{cliente.admin_temp_password ?? '—'}</span>
                    {cliente.admin_temp_password && (
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ padding: '2px 6px', fontSize: 10.5 }}
                        onClick={() => navigator.clipboard.writeText(cliente.admin_temp_password!)}
                        title="Copiar clave"
                      >
                        <Copy size={10} />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {cliente.tenant_users && cliente.tenant_users.length > 0 && (
              <div style={{ paddingTop: 8, borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: 0.4, textTransform: 'uppercase', color: 'var(--text-3)' }}>
                  Usuarios registrados en la suite ({cliente.tenant_users.length})
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {cliente.tenant_users.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => navigator.clipboard.writeText(u.email)}
                      title="Clic para copiar email"
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: 6,
                        padding: '4px 10px', borderRadius: 999,
                        background: 'var(--surface-2)', border: '1px solid var(--border)',
                        fontSize: 11.5, color: 'var(--text-1)', cursor: 'pointer',
                      }}
                    >
                      <span style={{ width: 6, height: 6, borderRadius: '50%', background: u.active ? '#22c55e' : '#ef4444' }} />
                      <span style={{ fontFamily: 'monospace' }}>{u.email}</span>
                      <span style={{ fontSize: 10, color: 'var(--text-3)' }}>({u.role})</span>
                      <Copy size={10} style={{ color: 'var(--text-3)' }} />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div style={{ fontSize: 12, color: 'var(--text-3)' }}>
            Aún no tiene admin temporal provisionado en la suite. Pulsa "Crear admin temporal" para generarlo al instante.
          </div>
        )}
      </div>

      {error && (
        <div style={{ background: 'rgba(255,69,58,0.08)', border: '1px solid rgba(255,69,58,0.2)', borderRadius: 9, padding: '9px 12px', fontSize: 12, color: '#ff453a' }}>
          {error}
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <button type="button" className="btn-secondary" onClick={startEdit}>
          <Pencil size={12} strokeWidth={1.75} /> Editar empresa
        </button>
        <button
          type="button"
          className="btn-ghost"
          onClick={onDelete}
          disabled={deleting}
          style={{ color: '#ef4444', borderColor: 'rgba(239,68,68,0.25)' }}
        >
          <Trash2 size={12} strokeWidth={1.75} /> {deleting ? 'Eliminando...' : 'Eliminar empresa'}
        </button>
      </div>
    </div>
  )
}

function TabDatabase({ cliente, apiKeys, newKey, showKey, toggling, generating, onToggleApi, onGenerateKey, onRevokeKey, onToggleShow }: {
  cliente: Cliente
  apiKeys: ApiKey[]
  newKey: string | null
  showKey: boolean
  toggling: boolean
  generating: boolean
  onToggleApi: () => void
  onGenerateKey: () => void
  onRevokeKey: (id: number) => void
  onToggleShow: () => void
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

      {/* DB info */}
      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(10,132,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Database size={16} strokeWidth={1.75} color="#0a84ff" />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)', letterSpacing: '-0.2px' }}>
            {cliente.db_name ?? `erp_${cliente.slug}`}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 2 }}>MySQL 8 · leymaken_mysql:3307</div>
        </div>
        <span className={`badge ${cliente.db_name ? 'badge-green' : 'badge-gray'}`}>
          {cliente.db_name ? 'Activa' : 'Sin crear'}
        </span>
      </div>

      {/* API toggle */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: cliente.api_enabled ? 18 : 0 }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)', letterSpacing: '-0.2px' }}>
              API pública
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 2 }}>
              Permite que el WA Agent y otros sistemas consuman datos de este cliente
            </div>
          </div>
          <button
            onClick={onToggleApi}
            disabled={toggling}
            style={{
              padding: '7px 14px', borderRadius: 20, border: 'none', cursor: 'pointer',
              fontSize: 12, fontWeight: 600,
              background: cliente.api_enabled ? 'rgba(52,211,153,0.12)' : 'var(--surface-2)',
              color: cliente.api_enabled ? '#34d399' : 'var(--text-2)',
            }}
          >
            {toggling ? '...' : cliente.api_enabled ? 'Habilitada' : 'Deshabilitada'}
          </button>
        </div>

        {cliente.api_enabled && (
          <>
            <div style={{ height: 1, background: 'var(--border)', margin: '0 0 16px' }} />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-2)' }}>API Keys</div>
              <button className="btn-ghost" onClick={onGenerateKey} disabled={generating}>
                {generating ? <Loader2 size={11} style={{ animation: 'spin 1s linear infinite' }} /> : <Plus size={11} />}
                Generar key
              </button>
            </div>

            {newKey && (
              <div style={{ background: 'rgba(52,211,153,0.07)', border: '1px solid rgba(52,211,153,0.2)', borderRadius: 9, padding: '10px 14px', marginBottom: 12 }}>
                <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: 0.3, color: '#34d399', marginBottom: 6 }}>
                  GUARDA ESTA KEY — no se mostrará de nuevo
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <code style={{ flex: 1, fontSize: 11, color: 'var(--text-1)', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                    {showKey ? newKey : '•'.repeat(40)}
                  </code>
                  <button type="button" aria-label={showKey ? 'Ocultar key' : 'Mostrar key'} onClick={onToggleShow} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-3)' }}>
                    {showKey ? <EyeOff size={13} /> : <Eye size={13} />}
                  </button>
                  <button type="button" aria-label="Copiar key" onClick={() => navigator.clipboard.writeText(newKey)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-3)' }}>
                    <Copy size={13} />
                  </button>
                </div>
              </div>
            )}

            {apiKeys.map((k) => (
              <div key={k.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', borderBottom: '1px solid var(--border)' }}>
                <Key size={13} strokeWidth={1.75} color="var(--text-3)" />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-1)' }}>{k.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'monospace', marginTop: 1 }}>{k.key_prefix}...</div>
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                  {k.last_used_at ? `Usado ${new Date(k.last_used_at).toLocaleDateString('es-DO')}` : 'Sin uso'}
                </div>
                <span className={`badge ${k.is_active ? 'badge-green' : 'badge-gray'}`} style={{ fontSize: 10 }}>
                  {k.is_active ? 'activa' : 'revocada'}
                </span>
                <button type="button" aria-label="Revocar API key" onClick={() => onRevokeKey(k.id)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-3)' }}>
                  <Trash2 size={13} strokeWidth={1.75} />
                </button>
              </div>
            ))}
          </>
        )}
      </div>

      {/* Endpoint info */}
      {cliente.api_enabled && (
        <div className="card" style={{ background: 'var(--surface-2)' }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: 0.3, color: 'var(--text-muted)', marginBottom: 8, textTransform: 'uppercase' }}>
            Endpoint base
          </div>
          <code style={{ fontSize: 12, color: 'var(--text-1)', fontFamily: 'monospace' }}>
            https://erp.leymaken.com/api/v1/{cliente.slug}
          </code>
          <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {['GET /catalog', 'GET /clients', 'POST /orders', 'GET /inventory'].map((e) => (
              <span key={e} style={{ fontSize: 10, padding: '2px 8px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 20, color: 'var(--text-2)', fontFamily: 'monospace' }}>
                {e}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

const ORIGIN_LABELS: Record<string, string> = {
  core:               'Core',
  addon_web:          'Add-ons · Web & Storefront',
  addon_ai:           'Add-ons · Agentes IA & Notificaciones',
  addon_infra:        'Add-ons · Fiscal & Infraestructura',
  addon_inmobiliaria: 'Add-ons · Inmobiliaria',
  commerce:           'Commerce',
  gerencia:           'Gerencia',
  booking:            'Booking',
  construccion:       'Construcción',
  agrimensura:        'Agrimensura',
  prestamos:          'Préstamos',
  ecommerce:          'eCommerce',
  addon:              'Add-ons transversales',
}

const ORIGIN_ORDER = Object.keys(ORIGIN_LABELS)

function TabModulos({
  clienteId,
  suites,
  primarySuiteId,
}: {
  clienteId: number
  suites: { id: number; slug: string; nombre: string }[]
  primarySuiteId?: number | null
}) {
  const [selectedSuiteId, setSelectedSuiteId] = useState<number | null>(
    primarySuiteId ?? suites[0]?.id ?? null
  )
  const [modules, setModules] = useState<ClienteModuleItem[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving]   = useState(false)
  const [error, setError]     = useState<string | null>(null)

  const activeSuite = suites.find((s) => s.id === selectedSuiteId) ?? suites[0] ?? null

  useEffect(() => {
    setLoading(true)
    setError(null)
    api.get(`/clientes/${clienteId}/modules`, {
      params: activeSuite ? { suite_id: activeSuite.id } : undefined,
    })
      .then((r) => setModules(r.data.modules ?? []))
      .catch(() => setError('No se pudieron cargar los módulos de la empresa.'))
      .finally(() => setLoading(false))
  }, [clienteId, activeSuite?.id])

  const toggleModule = async (mod: ClienteModuleItem) => {
    const nextIds = mod.enabled
      ? modules.filter((m) => m.enabled && m.id !== mod.id).map((m) => m.id)
      : [...modules.filter((m) => m.enabled).map((m) => m.id), mod.id]

    setSaving(true)
    setError(null)
    try {
      const { data } = await api.patch(`/clientes/${clienteId}/modules`, {
        suite_id: activeSuite?.id ?? null,
        enabled_module_ids: nextIds,
      })
      setModules(data.modules ?? [])
    } catch {
      setError('No se pudo actualizar los módulos.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="card" style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
        <Loader2 size={18} style={{ animation: 'spin 1s linear infinite', color: 'var(--text-3)' }} />
      </div>
    )
  }

  const baseMods  = modules.filter((m) => m.in_suite)
  const extraMods = modules.filter((m) => !m.in_suite)
  const groupedExtra = extraMods.reduce<Record<string, ClienteModuleItem[]>>((acc, m) => {
    const key = m.origin_suite_slug ?? 'addon'
    if (!acc[key]) acc[key] = []
    acc[key].push(m)
    return acc
  }, {})

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {suites.length > 1 && (
        <div className="card" style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-2)' }}>
            Configurando módulos para la suite:
          </span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {suites.map((s) => {
              const active = s.id === activeSuite?.id
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedSuiteId(s.id)}
                  style={{
                    padding: '6px 14px', borderRadius: 20, fontSize: 12, fontWeight: active ? 600 : 500,
                    cursor: 'pointer',
                    background: active ? 'rgba(5,150,105,0.16)' : 'var(--surface-2)',
                    border: `1px solid ${active ? 'rgba(5,150,105,0.5)' : 'var(--border)'}`,
                    color: active ? 'var(--accent)' : 'var(--text-2)',
                  }}
                >
                  {s.nombre}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {error && (
        <div style={{ background: 'rgba(255,69,58,0.08)', border: '1px solid rgba(255,69,58,0.2)', borderRadius: 10, padding: '10px 14px', fontSize: 12, color: '#ff453a' }}>
          {error}
        </div>
      )}

      {/* Suite base modules */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)' }}>
              Incluidos en {activeSuite?.nombre ?? 'su suite'}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 2 }}>
              Activos por defecto en esta suite (puedes desactivar alguno si no lo usa)
            </div>
          </div>
          <span className="badge badge-green">{baseMods.filter((m) => m.enabled).length} / {baseMods.length}</span>
        </div>
        {baseMods.length === 0 ? (
          <div style={{ fontSize: 12, color: 'var(--text-3)' }}>Sin suite asignada</div>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {baseMods.map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={saving}
                onClick={() => toggleModule(m)}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  padding: '6px 12px', borderRadius: 20, cursor: saving ? 'wait' : 'pointer',
                  background: m.enabled ? 'rgba(5,150,105,0.14)' : 'var(--surface-2)',
                  border: `1px solid ${m.enabled ? 'rgba(5,150,105,0.4)' : 'var(--border)'}`,
                  fontSize: 12, fontWeight: m.enabled ? 600 : 400,
                  color: m.enabled ? 'var(--text-1)' : 'var(--text-3)',
                }}
                title={m.descripcion ?? m.nombre}
              >
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: m.enabled ? '#22c55e' : 'var(--text-muted)' }} />
                {m.nombre}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Cross-suite / Add-on modules */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)' }}>
              Módulos adicionales (otras suites y add-ons)
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 2 }}>
              Activa módulos de otras suites para este cliente; las dependencias se habilitan automáticamente
            </div>
          </div>
          <span className="badge badge-violet">{extraMods.filter((m) => m.enabled).length} activos</span>
        </div>

        {Object.entries(groupedExtra)
          .sort(([a], [b]) => {
            const ia = ORIGIN_ORDER.indexOf(a)
            const ib = ORIGIN_ORDER.indexOf(b)
            return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib)
          })
          .map(([origin, list]) => (
          <div key={origin}>
            <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: 0.5, textTransform: 'uppercase', color: 'var(--text-3)', marginBottom: 8 }}>
              {ORIGIN_LABELS[origin] ?? origin}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {list.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={saving}
                  onClick={() => toggleModule(m)}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                    padding: '6px 12px', borderRadius: 20, cursor: saving ? 'wait' : 'pointer',
                    background: m.enabled ? 'rgba(139,92,246,0.16)' : 'var(--surface-2)',
                    border: `1px solid ${m.enabled ? 'rgba(139,92,246,0.45)' : 'var(--border)'}`,
                    fontSize: 12, fontWeight: m.enabled ? 600 : 400,
                    color: m.enabled ? 'var(--text-1)' : 'var(--text-2)',
                  }}
                  title={m.descripcion ?? m.nombre}
                >
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: m.enabled ? '#8b5cf6' : 'var(--text-muted)' }} />
                  {m.nombre}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function TabActividad({ clienteId: _clienteId }: { clienteId: number }) {
  return (
    <div className="card" style={{ color: 'var(--text-3)', fontSize: 13, textAlign: 'center', padding: 40 }}>
      <RefreshCw size={18} strokeWidth={1.75} style={{ marginBottom: 8, opacity: 0.4 }} />
      <div>Historial de actividad próximamente</div>
    </div>
  )
}
