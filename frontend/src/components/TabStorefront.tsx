import { useState, useEffect } from 'react'
import { Globe, Save, Trash2, Loader2, ExternalLink, CheckCircle2, AlertCircle, RefreshCw, Link2, Unlink } from 'lucide-react'
import api from '@/api/client'
import type { ClienteStorefront, StorefrontTemplateSlug, CfPagesProject } from '@/types'

const TEMPLATES: { value: StorefrontTemplateSlug; label: string; desc: string }[] = [
  { value: 'ecommerce',     label: 'Tienda Online',      desc: 'Catálogo, carrito, checkout, rifas y pedidos' },
  { value: 'tours-booking', label: 'Tours & Booking',    desc: 'Catálogo de experiencias y formulario de reservas' },
  { value: 'real-estate',   label: 'Inmobiliaria',       desc: 'Propiedades en venta/alquiler y fichas técnicas' },
  { value: 'portfolio',     label: 'Corporativa / Web',  desc: 'Landing informativa, servicios y portafolio' },
  { value: 'licorlab',      label: 'LicorLab (Custom)',  desc: 'Plantilla especializada de licores y ofertas' },
]

export default function TabStorefront({ clienteId, clienteNombre }: { clienteId: number; clienteNombre: string }) {
  const [data, setData]           = useState<ClienteStorefront | null>(null)
  const [loading, setLoading]     = useState(true)
  const [saving, setSaving]       = useState(false)
  const [deleting, setDeleting]   = useState(false)
  const [savedMsg, setSavedMsg]   = useState<string | null>(null)
  const [error, setError]         = useState<string | null>(null)

  const [cfProjects, setCfProjects]     = useState<CfPagesProject[]>([])
  const [cfLoading, setCfLoading]       = useState(false)
  const [cfError, setCfError]           = useState<string | null>(null)
  const [cfLoaded, setCfLoaded]         = useState(false)

  useEffect(() => {
    setLoading(true)
    api.get<ClienteStorefront>(`/clientes/${clienteId}/storefront`)
      .then((res) => setData(res.data))
      .catch(() => setError('No se pudo cargar la configuración del sitio web.'))
      .finally(() => setLoading(false))
  }, [clienteId])

  const loadCfProjects = () => {
    setCfLoading(true)
    setCfError(null)
    api.get<CfPagesProject[]>('/cloudflare/pages')
      .then((res) => { setCfProjects(res.data); setCfLoaded(true) })
      .catch((err) => {
        const msg = err?.response?.data?.error ?? 'Error al cargar proyectos de Cloudflare.'
        setCfError(msg)
      })
      .finally(() => setCfLoading(false))
  }

  const selectProject = (project: CfPagesProject) => {
    if (!data) return
    const domain = project.domains[0] ?? project.subdomain ?? null
    setData({
      ...data,
      cf_project_name: project.name,
      domain: domain ?? data.domain,
    })
  }

  const unlinkProject = () => {
    if (!data) return
    setData({ ...data, cf_project_name: null })
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!data) return
    setSaving(true)
    setError(null)
    setSavedMsg(null)
    try {
      const res = await api.put<ClienteStorefront>(`/clientes/${clienteId}/storefront`, {
        domain:           data.domain || null,
        cf_project_name:  data.cf_project_name || null,
        template_slug:    data.template_slug,
        company_id:       data.company_id || null,
        api_base:         data.api_base || null,
        is_active:        data.is_active,
        theme:            data.theme || {},
        integrations:     data.integrations || {},
      })
      setData(res.data)
      setSavedMsg('Configuración guardada.')
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg || 'No se pudo guardar la configuración.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!window.confirm(`¿Desvincular el sitio web de "${clienteNombre}"?`)) return
    setDeleting(true)
    setError(null)
    setSavedMsg(null)
    try {
      await api.delete(`/clientes/${clienteId}/storefront`)
      const res = await api.get<ClienteStorefront>(`/clientes/${clienteId}/storefront`)
      setData(res.data)
      setSavedMsg('Sitio web desvinculado.')
    } catch {
      setError('No se pudo desvincular el sitio web.')
    } finally {
      setDeleting(false)
    }
  }

  if (loading || !data) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
        <Loader2 size={20} style={{ animation: 'spin 1s linear infinite', color: 'var(--text-3)' }} />
      </div>
    )
  }

  const theme        = data.theme || {}
  const integrations = data.integrations || {}

  // CF picker: projects available to assign (unassigned, or already this client's)
  const availableProjects = cfProjects.filter(
    (p) => !p.assigned_to || p.assigned_to.cliente_id === clienteId
  )
  const assignedElsewhere = cfProjects.filter(
    (p) => p.assigned_to && p.assigned_to.cliente_id !== clienteId
  )

  return (
    <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

      {/* ── Cloudflare Pages picker ── */}
      <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Globe size={16} style={{ color: 'var(--accent)' }} />
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)' }}>Proyecto Cloudflare Pages</div>
              <div style={{ fontSize: 11, color: 'var(--text-3)' }}>Selecciona el proyecto CF de este cliente</div>
            </div>
          </div>
          <button
            type="button"
            onClick={loadCfProjects}
            disabled={cfLoading}
            className="btn-secondary"
            style={{ fontSize: 12, padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 6 }}
          >
            {cfLoading
              ? <Loader2 size={12} style={{ animation: 'spin 1s linear infinite' }} />
              : <RefreshCw size={12} />
            }
            {cfLoaded ? 'Actualizar' : 'Cargar proyectos'}
          </button>
        </div>

        {/* Current selection */}
        {data.cf_project_name ? (
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '10px 14px', borderRadius: 8,
            background: 'rgba(5,150,105,0.12)', border: '1px solid rgba(5,150,105,0.3)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Link2 size={14} style={{ color: 'var(--accent)' }} />
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)' }}>{data.cf_project_name}</div>
                {data.domain && (
                  <a href={`https://${data.domain}`} target="_blank" rel="noreferrer"
                    style={{ fontSize: 11, color: 'var(--accent)', textDecoration: 'none' }}>
                    {data.domain} ↗
                  </a>
                )}
              </div>
            </div>
            <button type="button" onClick={unlinkProject} className="btn-ghost"
              style={{ fontSize: 11, color: '#f87171', display: 'flex', alignItems: 'center', gap: 4 }}>
              <Unlink size={12} /> Desenlazar
            </button>
          </div>
        ) : (
          <div style={{ fontSize: 12, color: 'var(--text-3)', fontStyle: 'italic' }}>
            Sin proyecto CF asignado — carga los proyectos y selecciona uno
          </div>
        )}

        {cfError && (
          <div style={{ fontSize: 12, color: '#f87171', display: 'flex', alignItems: 'center', gap: 6 }}>
            <AlertCircle size={12} /> {cfError}
          </div>
        )}

        {/* Project list */}
        {cfLoaded && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 260, overflowY: 'auto' }}>
            {availableProjects.length === 0 && assignedElsewhere.length === 0 && (
              <div style={{ fontSize: 12, color: 'var(--text-3)', textAlign: 'center', padding: '12px 0' }}>
                No se encontraron proyectos en tu cuenta CF.
              </div>
            )}

            {availableProjects.map((p) => {
              const isSelected = data.cf_project_name === p.name
              return (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => isSelected ? unlinkProject() : selectProject(p)}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '8px 12px', borderRadius: 8, textAlign: 'left', cursor: 'pointer',
                    border: isSelected ? '1px solid rgba(5,150,105,0.5)' : '1px solid var(--border)',
                    background: isSelected ? 'rgba(5,150,105,0.1)' : 'var(--surface-2)',
                    transition: 'all 0.15s',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-1)' }}>{p.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-3)' }}>
                      {p.domains[0] ?? p.subdomain ?? '—'}
                    </div>
                  </div>
                  {isSelected && <CheckCircle2 size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />}
                </button>
              )
            })}

            {assignedElsewhere.length > 0 && (
              <>
                <div style={{ fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.08em', padding: '4px 2px' }}>
                  Asignados a otro cliente
                </div>
                {assignedElsewhere.map((p) => (
                  <div key={p.name} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '8px 12px', borderRadius: 8,
                    border: '1px solid var(--border)', background: 'var(--surface-2)', opacity: 0.5,
                  }}>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-2)' }}>{p.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-3)' }}>
                        {p.domains[0] ?? p.subdomain ?? '—'}
                      </div>
                    </div>
                    <span style={{ fontSize: 11, color: 'var(--text-3)' }}>{p.assigned_to?.nombre}</span>
                  </div>
                ))}
              </>
            )}
          </div>
        )}
      </div>

      {/* ── Main storefront config ── */}
      <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)' }}>Configuración del Sitio</div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text-2)', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={data.is_active}
              onChange={(e) => setData({ ...data, is_active: e.target.checked })}
            />
            Activo en producción
          </label>
        </div>

        {error && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderRadius: 8, background: 'rgba(239,68,68,0.1)', color: '#f87171', fontSize: 12 }}>
            <AlertCircle size={14} /> {error}
          </div>
        )}
        {savedMsg && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderRadius: 8, background: 'rgba(34,197,94,0.1)', color: '#4ade80', fontSize: 12 }}>
            <CheckCircle2 size={14} /> {savedMsg}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <div>
            <label className="label">Dominio personalizado</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                className="input"
                placeholder="ejemplo.com"
                value={data.domain ?? ''}
                onChange={(e) => setData({ ...data, domain: e.target.value })}
              />
              {data.domain && (
                <a href={`https://${data.domain}`} target="_blank" rel="noreferrer"
                  className="btn-ghost" title="Abrir sitio" style={{ padding: '0 10px' }}>
                  <ExternalLink size={14} />
                </a>
              )}
            </div>
          </div>

          <div>
            <label className="label">Template</label>
            <select
              className="input"
              value={data.template_slug}
              onChange={(e) => setData({ ...data, template_slug: e.target.value as StorefrontTemplateSlug })}
            >
              {TEMPLATES.map((t) => (
                <option key={t.value} value={t.value}>{t.label} — {t.desc}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">API Base del Tenant</label>
            <input
              className="input"
              placeholder="https://apiv2.leymaken.com"
              value={data.api_base ?? ''}
              onChange={(e) => setData({ ...data, api_base: e.target.value })}
            />
          </div>

          <div>
            <label className="label">Company ID (opcional)</label>
            <input
              className="input"
              type="number"
              min={1}
              placeholder="ID en core-api"
              value={data.company_id ?? ''}
              onChange={(e) => setData({ ...data, company_id: e.target.value ? Number(e.target.value) : null })}
            />
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)' }}>Apariencia y Marca</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <div>
            <label className="label">Nombre público</label>
            <input className="input" placeholder={clienteNombre}
              value={theme.name ?? ''}
              onChange={(e) => setData({ ...data, theme: { ...theme, name: e.target.value } })} />
          </div>
          <div>
            <label className="label">Color primario (HEX)</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input type="color" value={theme.primary || '#22c55e'}
                onChange={(e) => setData({ ...data, theme: { ...theme, primary: e.target.value } })}
                style={{ width: 40, height: 36, padding: 2, borderRadius: 6, border: '1px solid var(--border)', background: 'transparent' }} />
              <input className="input" placeholder="#22c55e" value={theme.primary ?? ''}
                onChange={(e) => setData({ ...data, theme: { ...theme, primary: e.target.value } })} />
            </div>
          </div>
          <div>
            <label className="label">Tipografía</label>
            <input className="input" placeholder="Inter" value={theme.font ?? ''}
              onChange={(e) => setData({ ...data, theme: { ...theme, font: e.target.value } })} />
          </div>
          <div>
            <label className="label">URL del Logo</label>
            <input className="input" placeholder="https://..." value={theme.logo_url ?? ''}
              onChange={(e) => setData({ ...data, theme: { ...theme, logo_url: e.target.value } })} />
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)' }}>Integraciones y Píxeles</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <div>
            <label className="label">Google Analytics 4 (G-...)</label>
            <input className="input" placeholder="G-XXXXXXXXXX" value={integrations.ga4 ?? ''}
              onChange={(e) => setData({ ...data, integrations: { ...integrations, ga4: e.target.value } })} />
          </div>
          <div>
            <label className="label">Meta / Facebook Pixel</label>
            <input className="input" placeholder="123456789012345" value={integrations.fb_pixel ?? ''}
              onChange={(e) => setData({ ...data, integrations: { ...integrations, fb_pixel: e.target.value } })} />
          </div>
          <div>
            <label className="label">TikTok Pixel</label>
            <input className="input" placeholder="CXXXXXXXXXXXXXXXXX" value={integrations.tiktok_pixel ?? ''}
              onChange={(e) => setData({ ...data, integrations: { ...integrations, tiktok_pixel: e.target.value } })} />
          </div>
          <div>
            <label className="label">Instancia WhatsApp (Agents)</label>
            <input className="input" placeholder="nombre-instancia-evolution" value={integrations.whatsapp_instance ?? ''}
              onChange={(e) => setData({ ...data, integrations: { ...integrations, whatsapp_instance: e.target.value } })} />
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        {data.configured ? (
          <button type="button" className="btn-ghost" onClick={handleDelete} disabled={deleting}
            style={{ color: '#f87171' }}>
            {deleting ? <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} /> : <Trash2 size={13} />}
            Desvincular sitio
          </button>
        ) : <div />}

        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Save size={14} />}
          Guardar configuración web
        </button>
      </div>
    </form>
  )
}
