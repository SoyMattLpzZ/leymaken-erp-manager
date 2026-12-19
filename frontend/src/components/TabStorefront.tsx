import { useState, useEffect } from 'react'
import { Globe, Save, Trash2, Loader2, ExternalLink, CheckCircle2, AlertCircle } from 'lucide-react'
import api from '@/api/client'
import type { ClienteStorefront, StorefrontTemplateSlug } from '@/types'

const TEMPLATES: { value: StorefrontTemplateSlug; label: string; desc: string }[] = [
  { value: 'ecommerce',     label: 'eCommerce Genérico', desc: 'Catálogo, carrito, checkout, rifas y pedidos' },
  { value: 'tours-booking', label: 'Tours & Booking',    desc: 'Catálogo de experiencias y formulario de reservas' },
  { value: 'real-estate',   label: 'Inmobiliaria',       desc: 'Propiedades en venta/alquiler y fichas técnicas' },
  { value: 'portfolio',     label: 'Corporativa / Web',  desc: 'Landing informativa, servicios y portafolio' },
  { value: 'licorlab',      label: 'LicorLab (Custom)',  desc: 'Plantilla especializada de licores y ofertas' },
]

export default function TabStorefront({ clienteId, clienteNombre }: { clienteId: number; clienteNombre: string }) {
  const [data, setData]       = useState<ClienteStorefront | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving]   = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [savedMsg, setSavedMsg] = useState<string | null>(null)
  const [error, setError]     = useState<string | null>(null)

  useEffect(() => {
    setLoading(true)
    api.get<ClienteStorefront>(`/clientes/${clienteId}/storefront`)
      .then((res) => setData(res.data))
      .catch(() => setError('No se pudo cargar la configuración del sitio web.'))
      .finally(() => setLoading(false))
  }, [clienteId])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!data) return
    setSaving(true)
    setError(null)
    setSavedMsg(null)
    try {
      const res = await api.put<ClienteStorefront>(`/clientes/${clienteId}/storefront`, {
        domain:        data.domain || null,
        template_slug: data.template_slug,
        company_id:    data.company_id || null,
        api_base:      data.api_base || null,
        is_active:     data.is_active,
        theme:         data.theme || {},
        integrations:  data.integrations || {},
      })
      setData(res.data)
      setSavedMsg('Configuración guardada y disponible en el bridge de leymaken-storefront.')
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

  const theme = data.theme || {}
  const integrations = data.integrations || {}

  return (
    <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Globe size={18} style={{ color: 'var(--accent)' }} />
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-1)' }}>
                Sitio Web / Storefront (Cloudflare)
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-3)' }}>
                Conecta este cliente con el motor multi-tenant leymaken-storefront
              </div>
            </div>
          </div>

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
                <a
                  href={`https://${data.domain}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-ghost"
                  title="Abrir sitio"
                  style={{ padding: '0 10px' }}
                >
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
                <option key={t.value} value={t.value}>
                  {t.label} — {t.desc}
                </option>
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
            <input
              className="input"
              placeholder={clienteNombre}
              value={theme.name ?? ''}
              onChange={(e) => setData({ ...data, theme: { ...theme, name: e.target.value } })}
            />
          </div>
          <div>
            <label className="label">Color primario (HEX)</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="color"
                value={theme.primary || '#22c55e'}
                onChange={(e) => setData({ ...data, theme: { ...theme, primary: e.target.value } })}
                style={{ width: 40, height: 36, padding: 2, borderRadius: 6, border: '1px solid var(--border)', background: 'transparent' }}
              />
              <input
                className="input"
                placeholder="#22c55e"
                value={theme.primary ?? ''}
                onChange={(e) => setData({ ...data, theme: { ...theme, primary: e.target.value } })}
              />
            </div>
          </div>
          <div>
            <label className="label">Tipografía</label>
            <input
              className="input"
              placeholder="Inter"
              value={theme.font ?? ''}
              onChange={(e) => setData({ ...data, theme: { ...theme, font: e.target.value } })}
            />
          </div>
          <div>
            <label className="label">URL del Logo</label>
            <input
              className="input"
              placeholder="https://..."
              value={theme.logo_url ?? ''}
              onChange={(e) => setData({ ...data, theme: { ...theme, logo_url: e.target.value } })}
            />
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)' }}>Integraciones y Píxeles</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <div>
            <label className="label">Google Analytics 4 (G-...)</label>
            <input
              className="input"
              placeholder="G-XXXXXXXXXX"
              value={integrations.ga4 ?? ''}
              onChange={(e) => setData({ ...data, integrations: { ...integrations, ga4: e.target.value } })}
            />
          </div>
          <div>
            <label className="label">Meta / Facebook Pixel</label>
            <input
              className="input"
              placeholder="123456789012345"
              value={integrations.fb_pixel ?? ''}
              onChange={(e) => setData({ ...data, integrations: { ...integrations, fb_pixel: e.target.value } })}
            />
          </div>
          <div>
            <label className="label">TikTok Pixel</label>
            <input
              className="input"
              placeholder="CXXXXXXXXXXXXXXXXX"
              value={integrations.tiktok_pixel ?? ''}
              onChange={(e) => setData({ ...data, integrations: { ...integrations, tiktok_pixel: e.target.value } })}
            />
          </div>
          <div>
            <label className="label">Instancia WhatsApp (Agents)</label>
            <input
              className="input"
              placeholder="nombre-instancia-evolution"
              value={integrations.whatsapp_instance ?? ''}
              onChange={(e) => setData({ ...data, integrations: { ...integrations, whatsapp_instance: e.target.value } })}
            />
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        {data.configured ? (
          <button type="button" className="btn-ghost" onClick={handleDelete} disabled={deleting} style={{ color: '#f87171' }}>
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
