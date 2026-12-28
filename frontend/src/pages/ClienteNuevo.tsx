import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Loader2, Bot, Search } from 'lucide-react'
import api from '@/api/client'
import type { Suite } from '@/types'
import { getDefaultHost } from '@/utils/portal'

interface AgentClientSuggestion {
  id: number
  nombre: string
  name?: string | null
  slug: string
  email?: string | null
  plan?: string | null
}

export default function ClienteNuevo() {
  const navigate = useNavigate()
  const [suites, setSuites]   = useState<Suite[]>([])
  const [saving, setSaving]   = useState(false)
  const [error, setError]     = useState<string | null>(null)
  const [agentClients, setAgentClients] = useState<AgentClientSuggestion[]>([])
  const [searchSister, setSearchSister] = useState('')
  const [showDropdown, setShowDropdown] = useState(false)
  const [linkedFrom, setLinkedFrom]     = useState<string | null>(null)

  const [form, setForm] = useState({
    nombre:   '',
    slug:     '',
    email:    '',
    plan:     'starter' as 'starter' | 'pro' | 'enterprise',
    suite_id: '' as string | number,
  })

  useEffect(() => {
    api.get('/suites').then((r) => setSuites(r.data))
    api.get<{ clients: AgentClientSuggestion[] }>('/system/agent-clients')
      .then((r) => setAgentClients(r.data?.clients ?? []))
      .catch(() => setAgentClients([]))
  }, [])

  const slugify = (s: string) =>
    s.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')

  const handleNombre = (v: string) => {
    setForm((f) => ({ ...f, nombre: v, slug: slugify(v) }))
  }

  const filteredAgentClients = agentClients.filter((c) => {
    const q = searchSister.trim().toLowerCase()
    if (!q) return true
    return (
      (c.nombre || '').toLowerCase().includes(q) ||
      (c.slug || '').toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q)
    )
  }).slice(0, 6)

  const pickAgentClient = (c: AgentClientSuggestion) => {
    const validPlan = (c.plan === 'pro' || c.plan === 'enterprise' ? c.plan : 'starter') as 'starter' | 'pro' | 'enterprise'
    setForm((f) => ({
      ...f,
      nombre: c.nombre || c.name || '',
      slug:   c.slug || slugify(c.nombre || c.name || ''),
      email:  c.email || '',
      plan:   validPlan,
    }))
    setLinkedFrom(c.nombre || c.name || c.slug)
    setSearchSister('')
    setShowDropdown(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSaving(true)
    try {
      const payload = {
        nombre:   form.nombre,
        slug:     form.slug,
        email:    form.email || null,
        plan:     form.plan,
        suite_id: form.suite_id !== '' ? Number(form.suite_id) : null,
      }
      const { data } = await api.post('/clientes', payload)
      navigate(`/clientes/${data.id}`)
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg ?? 'Error al crear la empresa')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22, maxWidth: 560 }}>

      {/* Back */}
      <div>
        <button
          onClick={() => navigate('/clientes')}
          style={{ display: 'flex', alignItems: 'center', gap: 5, background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-3)', fontSize: 12, padding: 0, marginBottom: 12 }}
        >
          <ArrowLeft size={13} strokeWidth={1.75} /> Volver
        </button>
        <h1 style={{ fontSize: 21, fontWeight: 700, color: 'var(--text-1)', margin: 0, letterSpacing: '-0.5px' }}>
          Nueva empresa
        </h1>
        <p style={{ fontSize: 12, color: 'var(--text-3)', margin: '4px 0 0' }}>
          Registrar una empresa en el ERP Manager
        </p>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

          {agentClients.length > 0 && (
            <div style={{ position: 'relative' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 600, color: '#22c55e' }}>
                  <Bot size={13} /> Importar desde Agent Manager
                </span>
                {linkedFrom && (
                  <span style={{ fontSize: 10, padding: '2px 7px', borderRadius: 99, background: 'rgba(34,197,94,0.14)', color: '#4ade80', fontWeight: 600 }}>
                    Vinculado: {linkedFrom}
                  </span>
                )}
              </div>
              <div style={{ position: 'relative' }}>
                <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} />
                <input
                  className="input"
                  style={{ paddingLeft: 30, fontSize: 12 }}
                  value={searchSister}
                  onFocus={() => setShowDropdown(true)}
                  onBlur={() => setTimeout(() => setShowDropdown(false), 160)}
                  onChange={(e) => { setSearchSister(e.target.value); setShowDropdown(true) }}
                  placeholder={`Buscar entre ${agentClients.length} cliente(s) de Agent Manager...`}
                />
              </div>
              {showDropdown && filteredAgentClients.length > 0 && (
                <div style={{
                  position: 'absolute', left: 0, right: 0, top: '100%', marginTop: 4, zIndex: 30,
                  background: 'var(--surface)', border: '1px solid var(--border-2)', borderRadius: 10,
                  boxShadow: '0 14px 32px rgba(0,0,0,0.45)', maxHeight: 210, overflowY: 'auto',
                }}>
                  {filteredAgentClients.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); pickAgentClient(c) }}
                      style={{
                        width: '100%', textAlign: 'left', padding: '9px 12px', border: 'none',
                        borderBottom: '1px solid var(--border)', background: 'transparent',
                        cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-1)' }}>{c.nombre}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-3)' }}>{c.slug}{c.email ? ` · ${c.email}` : ''}</div>
                      </div>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10, fontWeight: 600, padding: '2px 7px', borderRadius: 99, background: 'rgba(34,197,94,0.14)', color: '#4ade80' }}>
                        <Bot size={11} /> Agents
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <Field label="Nombre de la empresa" required>
            <input
              className="input"
              value={form.nombre}
              onChange={(e) => handleNombre(e.target.value)}
              placeholder="Ej: LicorLab S.R.L."
              required
            />
          </Field>

          <Field label="Slug / subdominio" required hint={getDefaultHost(form.slug || 'slug')}>
            <input
              className="input"
              value={form.slug}
              onChange={(e) => setForm((f) => ({ ...f, slug: slugify(e.target.value) }))}
              placeholder="Ej: licorlab"
              required
              pattern="[a-z0-9-]+"
              title="Solo letras minúsculas, números y guiones"
            />
          </Field>

          <Field label="Email de contacto">
            <input
              className="input"
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="contacto@empresa.com"
            />
          </Field>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Field label="Suite ERP">
              <select
                className="input"
                value={form.suite_id}
                onChange={(e) => setForm((f) => ({ ...f, suite_id: e.target.value }))}
              >
                <option value="">Sin asignar</option>
                {suites.map((s) => (
                  <option key={s.id} value={s.id}>{s.nombre}</option>
                ))}
              </select>
            </Field>

            <Field label="Plan">
              <select
                className="input"
                value={form.plan}
                onChange={(e) => setForm((f) => ({ ...f, plan: e.target.value as typeof form.plan }))}
              >
                <option value="starter">Starter</option>
                <option value="pro">Pro</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </Field>
          </div>

        </div>

        {error && (
          <div style={{ background: 'rgba(255,69,58,0.08)', border: '1px solid rgba(255,69,58,0.2)', borderRadius: 10, padding: '10px 14px', fontSize: 12, color: '#ff453a' }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button type="button" className="btn-ghost" onClick={() => navigate('/clientes')}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving
              ? <><Loader2 size={12} style={{ animation: 'spin 1s linear infinite' }} /> Guardando...</>
              : 'Crear empresa'
            }
          </button>
        </div>
      </form>

    </div>
  )
}

function Field({ label, required, hint, children }: {
  label: string
  required?: boolean
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      <label style={{ fontSize: 11, fontWeight: 600, letterSpacing: 0.3, textTransform: 'uppercase', color: 'var(--text-2)' }}>
        {label}{required && <span style={{ color: 'var(--accent)', marginLeft: 3 }}>*</span>}
      </label>
      {children}
      {hint && <div style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'monospace' }}>{hint}</div>}
    </div>
  )
}
