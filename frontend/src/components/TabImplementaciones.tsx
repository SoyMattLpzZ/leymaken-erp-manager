import { useState, useEffect, useCallback } from 'react'
import {
  Plug, Plus, Loader2, Trash2, Pencil, ExternalLink,
  CheckCircle2, AlertTriangle, WifiOff, RefreshCw,
  Fingerprint, Webhook, Database, Globe, Clock, X,
} from 'lucide-react'
import api from '@/api/client'
import type {
  ClienteImplementation,
  ImplementationType,
  ImplementationAuthType,
} from '@/types'

const TYPE_META: Record<ImplementationType, { label: string; badge: string; icon: React.ReactNode }> = {
  zkteco_biometric: { label: 'Biométrico ZKTeco', badge: 'badge-teal',   icon: <Fingerprint size={14} /> },
  custom_api:       { label: 'API Personalizada', badge: 'badge-blue',   icon: <Plug size={14} /> },
  webhook:          { label: 'Webhook / n8n',     badge: 'badge-violet', icon: <Webhook size={14} /> },
  erp_sync:         { label: 'Conector ERP',      badge: 'badge-amber',  icon: <Database size={14} /> },
  ecommerce_api:    { label: 'Tienda Web',        badge: 'badge-green',  icon: <Globe size={14} /> },
}

const MODULE_OPTIONS = [
  { value: '',            label: 'General / Sin módulo específico' },
  { value: 'rrhh',        label: 'RRHH / Asistencia (Ponches)' },
  { value: 'reportes',    label: 'Analítica y Reportes' },
  { value: 'inventario',  label: 'Inventario' },
  { value: 'ventas',      label: 'Ventas / POS' },
  { value: 'facturacion', label: 'Facturación' },
  { value: 'pedidos_web', label: 'Tienda Web / Pedidos' },
]

interface FormState {
  name: string
  type: ImplementationType
  module_slug: string
  base_url: string
  health_path: string
  auth_type: ImplementationAuthType
  auth_header: string
  auth_token: string
  poll_interval_seconds: number
  notes: string
  is_active: boolean
}

const EMPTY_FORM: FormState = {
  name: '',
  type: 'custom_api',
  module_slug: '',
  base_url: '',
  health_path: '/',
  auth_type: 'none',
  auth_header: 'X-API-Key',
  auth_token: '',
  poll_interval_seconds: 60,
  notes: '',
  is_active: true,
}

export default function TabImplementaciones({ clienteId, clienteNombre }: { clienteId: number; clienteNombre: string }) {
  const [items, setItems]         = useState<ClienteImplementation[]>([])
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState<string | null>(null)
  const [showForm, setShowForm]   = useState(false)
  const [editing, setEditing]     = useState<ClienteImplementation | null>(null)
  const [form, setForm]           = useState<FormState>(EMPTY_FORM)
  const [saving, setSaving]       = useState(false)
  const [testingId, setTestingId] = useState<number | null>(null)
  const [syncingId, setSyncingId] = useState<number | null>(null)
  const [syncMsg, setSyncMsg]     = useState<string | null>(null)
  const [togglingId, setTogglingId] = useState<number | null>(null)

  const load = useCallback(() => {
    setError(null)
    return api.get(`/clientes/${clienteId}/implementations`)
      .then((r) => setItems(r.data))
      .catch(() => setError('No se pudieron cargar las implementaciones.'))
      .finally(() => setLoading(false))
  }, [clienteId])

  useEffect(() => { load() }, [load])

  const openNew = (preset?: 'zkteco') => {
    setEditing(null)
    if (preset === 'zkteco') {
      setForm({
        ...EMPTY_FORM,
        name: `Reloj ZKTeco K20 — ${clienteNombre}`,
        type: 'zkteco_biometric',
        module_slug: 'rrhh',
        base_url: 'https://',
        health_path: '/health',
        poll_interval_seconds: 30,
        notes: 'Sincronización en tiempo real de ponches y usuarios del reloj biométrico ZKTeco K20.',
      })
    } else {
      setForm(EMPTY_FORM)
    }
    setShowForm(true)
  }

  const openEdit = (item: ClienteImplementation) => {
    setEditing(item)
    setForm({
      name: item.name,
      type: item.type,
      module_slug: item.module_slug ?? '',
      base_url: item.base_url,
      health_path: item.health_path || '/',
      auth_type: item.auth_type || 'none',
      auth_header: item.auth_header || 'X-API-Key',
      auth_token: item.auth_token || '',
      poll_interval_seconds: item.poll_interval_seconds || 60,
      notes: item.notes || '',
      is_active: item.is_active,
    })
    setShowForm(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const payload = {
        ...form,
        module_slug: form.module_slug || null,
        auth_header: form.auth_type === 'api_key' ? (form.auth_header || 'X-API-Key') : null,
        auth_token: form.auth_type === 'none' ? null : (form.auth_token || null),
        notes: form.notes || null,
      }
      if (editing) {
        const { data } = await api.patch(`/clientes/${clienteId}/implementations/${editing.id}`, payload)
        setItems((prev) => prev.map((x) => (x.id === editing.id ? data : x)))
      } else {
        const { data } = await api.post(`/clientes/${clienteId}/implementations`, payload)
        setItems((prev) => [data, ...prev])
      }
      setShowForm(false)
      setEditing(null)
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg ?? 'Error al guardar la implementación.')
    } finally {
      setSaving(false)
    }
  }

  const handleTest = async (item: ClienteImplementation) => {
    setTestingId(item.id)
    setError(null)
    try {
      const { data } = await api.post(`/clientes/${clienteId}/implementations/${item.id}/test`)
      setItems((prev) => prev.map((x) => (x.id === item.id ? data : x)))
    } catch {
      setError(`No se pudo ejecutar la prueba sobre "${item.name}".`)
    } finally {
      setTestingId(null)
    }
  }

  const handleSync = async (item: ClienteImplementation) => {
    setSyncingId(item.id)
    setError(null)
    setSyncMsg(null)
    try {
      const { data } = await api.post(`/clientes/${clienteId}/implementations/${item.id}/sync`, {
        include_commerce: true,
      })
      if (data.implementation) {
        setItems((prev) => prev.map((x) => (x.id === item.id ? data.implementation : x)))
      }
      const g = data.result?.gerencia_synced
      const c = data.result?.commerce_synced
      if (g) {
        setSyncMsg(
          `Sincronizado: ${g.gerencia_ventas ?? 0} ventas, ${g.gerencia_inventario ?? 0} inventario, ${g.gerencia_clientes ?? 0} clientes` +
          (c ? ` · Commerce: +${c.products_created ?? 0} productos, +${c.customers_created ?? 0} clientes.` : '.')
        )
      } else {
        setSyncMsg(`Sincronización completada para "${item.name}".`)
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg ?? `Error al sincronizar "${item.name}".`)
    } finally {
      setSyncingId(null)
    }
  }

  const handleToggle = async (item: ClienteImplementation) => {
    setTogglingId(item.id)
    setError(null)
    try {
      const { data } = await api.patch(`/clientes/${clienteId}/implementations/${item.id}`, {
        is_active: !item.is_active,
      })
      setItems((prev) => prev.map((x) => (x.id === item.id ? data : x)))
    } catch {
      setError('No se pudo actualizar el estado.')
    } finally {
      setTogglingId(null)
    }
  }

  const handleDelete = async (item: ClienteImplementation) => {
    if (!window.confirm(`¿Eliminar la implementación "${item.name}"?`)) return
    setError(null)
    try {
      await api.delete(`/clientes/${clienteId}/implementations/${item.id}`)
      setItems((prev) => prev.filter((x) => x.id !== item.id))
    } catch {
      setError('No se pudo eliminar la implementación.')
    }
  }

  if (loading) {
    return (
      <div className="card" style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
        <Loader2 size={18} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent)' }} />
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

      {/* Header bar */}
      <div className="card" style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-1)' }}>
            Implementaciones y APIs personalizadas
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 2 }}>
            Conecta APIs externas, relojes biométricos ZKTeco K20, webhooks y servicios dedicados para {clienteNombre}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn-secondary" onClick={() => openNew('zkteco')} style={{ fontSize: 12 }}>
            <Fingerprint size={13} />
            + ZKTeco K20
          </button>
          <button type="button" className="btn-primary" onClick={() => openNew()} style={{ fontSize: 12 }}>
            <Plus size={13} strokeWidth={2.3} />
            Nueva API
          </button>
        </div>
      </div>

      {error && (
        <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 10, padding: '10px 14px', fontSize: 12.5, color: '#ef4444' }}>
          {error}
        </div>
      )}

      {syncMsg && (
        <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.28)', borderRadius: 10, padding: '10px 14px', fontSize: 12.5, color: '#22c55e', display: 'flex', alignItems: 'center', gap: 8 }}>
          <CheckCircle2 size={15} />
          <span>{syncMsg}</span>
        </div>
      )}

      {/* Inline Create / Edit form */}
      {showForm && (
        <form onSubmit={handleSave} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14, borderColor: 'var(--accent)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-1)' }}>
              {editing ? `Editar: ${editing.name}` : 'Nueva implementación'}
            </div>
            <button type="button" onClick={() => { setShowForm(false); setEditing(null) }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)' }}>
              <X size={16} />
            </button>
          </div>

          <div className="two-col-grid">
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 5 }}>
                Nombre *
              </label>
              <input
                className="input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ej: API ZKTeco K20 — Ponches"
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 5 }}>
                Tipo de integración
              </label>
              <select
                className="input"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as ImplementationType })}
              >
                {Object.entries(TYPE_META).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="two-col-grid">
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 5 }}>
                URL base de la API *
              </label>
              <input
                className="input"
                type="url"
                value={form.base_url}
                onChange={(e) => setForm({ ...form, base_url: e.target.value })}
                placeholder="https://apiplazagalvez.leymaken.com"
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 5 }}>
                Endpoint de prueba (Health path)
              </label>
              <input
                className="input"
                value={form.health_path}
                onChange={(e) => setForm({ ...form, health_path: e.target.value })}
                placeholder="/health o /"
              />
            </div>
          </div>

          <div className="two-col-grid">
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 5 }}>
                Módulo destino en el ERP
              </label>
              <select
                className="input"
                value={form.module_slug}
                onChange={(e) => setForm({ ...form, module_slug: e.target.value })}
              >
                {MODULE_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 5 }}>
                Intervalo de sincronización (seg)
              </label>
              <input
                className="input"
                type="number"
                min={5}
                max={86400}
                value={form.poll_interval_seconds}
                onChange={(e) => setForm({ ...form, poll_interval_seconds: Number(e.target.value) || 60 })}
              />
            </div>
          </div>

          <div className="two-col-grid">
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 5 }}>
                Autenticación
              </label>
              <select
                className="input"
                value={form.auth_type}
                onChange={(e) => setForm({ ...form, auth_type: e.target.value as ImplementationAuthType })}
              >
                <option value="none">Sin autenticación</option>
                <option value="bearer">Bearer Token</option>
                <option value="api_key">Header API Key</option>
                <option value="basic">Basic Auth (user:pass)</option>
              </select>
            </div>

            {form.auth_type !== 'none' && (
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 5 }}>
                  {form.auth_type === 'api_key' ? 'Token / API Key' : 'Credencial / Token'}
                </label>
                <input
                  className="input"
                  type="password"
                  value={form.auth_token}
                  onChange={(e) => setForm({ ...form, auth_token: e.target.value })}
                  placeholder="Ingresa el token secreto..."
                />
              </div>
            )}
          </div>

          {form.auth_type === 'api_key' && (
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 5 }}>
                Nombre del Header
              </label>
              <input
                className="input"
                value={form.auth_header}
                onChange={(e) => setForm({ ...form, auth_header: e.target.value })}
                placeholder="X-API-Key o X-Device-Token"
              />
            </div>
          )}

          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 5 }}>
              Notas técnicas / Endpoints
            </label>
            <textarea
              className="input"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Detalles de uso, mapeo de usuarios, IP local del equipo, etc."
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn-secondary" onClick={() => { setShowForm(false); setEditing(null) }}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving && <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />}
              {editing ? 'Guardar cambios' : 'Registrar implementación'}
            </button>
          </div>
        </form>
      )}

      {/* List */}
      {items.length === 0 ? (
        <div className="card" style={{ padding: '44px 20px', textAlign: 'center', color: 'var(--text-3)' }}>
          <Plug size={24} strokeWidth={1.6} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
          <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-1)', marginBottom: 4 }}>
            Sin implementaciones configuradas
          </div>
          <div style={{ fontSize: 12, maxWidth: 420, margin: '0 auto' }}>
            Registra aquí las APIs personalizadas de este cliente (como el puente de ponches ZKTeco K20) para monitorearlas y conectarlas con su suite.
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {items.map((item) => {
            const meta = TYPE_META[item.type] ?? TYPE_META.custom_api
            const isOnline = item.last_status === 'online'
            const isOffline = item.last_status === 'offline' || item.last_status === 'error'
            return (
              <div key={item.id} className="card" style={{ padding: '16px 20px', opacity: item.is_active ? 1 : 0.65 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--text-1)' }}>
                        {item.name}
                      </span>
                      <span className={`badge ${meta.badge}`} style={{ fontSize: 10.5 }}>
                        {meta.icon} {meta.label}
                      </span>
                      {item.module_slug && (
                        <span className="badge badge-gray" style={{ fontSize: 10.5 }}>
                          Módulo: {item.module_slug}
                        </span>
                      )}
                      {!item.is_active && (
                        <span className="badge badge-red" style={{ fontSize: 10.5 }}>Pausada</span>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6, flexWrap: 'wrap', fontSize: 12 }}>
                      <a
                        href={item.base_url}
                        target="_blank"
                        rel="noreferrer"
                        style={{ fontFamily: 'monospace', color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        {item.base_url}{item.health_path && item.health_path !== '/' ? item.health_path : ''}
                        <ExternalLink size={11} />
                      </a>
                      <span style={{ color: 'var(--text-3)' }}>·</span>
                      <span style={{ color: 'var(--text-3)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Clock size={11} /> Sync cada {item.poll_interval_seconds}s
                      </span>
                      <span style={{ color: 'var(--text-3)' }}>·</span>
                      <span style={{ color: 'var(--text-3)' }}>
                        Auth: <strong style={{ color: 'var(--text-2)' }}>{item.auth_type}</strong>
                      </span>
                    </div>

                    {item.notes && (
                      <div style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 8, lineHeight: 1.45 }}>
                        {item.notes}
                      </div>
                    )}
                  </div>

                  {/* Live status pill */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                    {isOnline ? (
                      <span className="badge badge-green">
                        <CheckCircle2 size={11} /> Online · HTTP {item.last_http_code} ({item.last_latency_ms}ms)
                      </span>
                    ) : isOffline ? (
                      <span className="badge badge-red">
                        {item.last_status === 'error' ? <AlertTriangle size={11} /> : <WifiOff size={11} />}
                        {item.last_http_code ? `Offline · HTTP ${item.last_http_code}` : 'Sin conexión'}
                      </span>
                    ) : (
                      <span className="badge badge-gray">Sin probar</span>
                    )}
                    {item.last_checked_at && (
                      <span style={{ fontSize: 10.5, color: 'var(--text-3)' }}>
                        Última prueba: {new Date(item.last_checked_at).toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>

                {item.last_response_preview && (
                  <div style={{
                    marginTop: 10,
                    padding: '8px 12px',
                    borderRadius: 8,
                    background: 'var(--surface-2)',
                    border: '1px solid var(--border)',
                    fontFamily: 'monospace',
                    fontSize: 11,
                    color: 'var(--text-2)',
                    overflowX: 'auto',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-all',
                  }}>
                    {item.last_response_preview}
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                  {item.type === 'erp_sync' && (
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={syncingId === item.id}
                      onClick={() => handleSync(item)}
                      style={{ fontSize: 12, padding: '5px 12px' }}
                    >
                      {syncingId === item.id ? <Loader2 size={12} style={{ animation: 'spin 1s linear infinite' }} /> : <Database size={12} />}
                      {syncingId === item.id ? 'Sincronizando...' : 'Sincronizar datos'}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={testingId === item.id}
                    onClick={() => handleTest(item)}
                    style={{ fontSize: 12, padding: '5px 11px' }}
                  >
                    {testingId === item.id ? <Loader2 size={12} style={{ animation: 'spin 1s linear infinite' }} /> : <RefreshCw size={12} />}
                    Probar conexión
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => openEdit(item)}
                  >
                    <Pencil size={12} /> Editar
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    disabled={togglingId === item.id}
                    onClick={() => handleToggle(item)}
                    style={{ color: item.is_active ? '#f59e0b' : '#22c55e' }}
                  >
                    {item.is_active ? 'Pausar' : 'Activar'}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => handleDelete(item)}
                    style={{ color: '#ef4444' }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
