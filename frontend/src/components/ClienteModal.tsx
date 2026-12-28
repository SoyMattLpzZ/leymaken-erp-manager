import { useState, useEffect, useRef } from 'react'
import { X, Loader2, Copy, CheckCircle, ExternalLink, ShieldCheck, Bot, Search } from 'lucide-react'
import api from '@/api/client'
import type { Suite, Cliente } from '@/types'
import { getDefaultHost, getPortalUrl } from '@/utils/portal'

interface AgentClientSuggestion {
  id: number
  nombre: string
  name?: string | null
  company_name?: string | null
  slug: string
  email?: string | null
  phone?: string | null
  plan?: string | null
  agents_count?: number
  source: string
}

interface Props {
  open: boolean
  onClose: () => void
  onCreated?: (c: Cliente) => void
}

export default function ClienteModal({ open, onClose, onCreated }: Props) {
  const [suites, setSuites]     = useState<Suite[]>([])
  const [saving, setSaving]     = useState(false)
  const [error, setError]       = useState<string | null>(null)
  const [created, setCreated]   = useState<Cliente | null>(null)
  const [copied, setCopied]     = useState(false)
  const [agentClients, setAgentClients] = useState<AgentClientSuggestion[]>([])
  const [searchSister, setSearchSister] = useState('')
  const [showDropdown, setShowDropdown] = useState(false)
  const [linkedFrom, setLinkedFrom]     = useState<string | null>(null)
  const firstRef                = useRef<HTMLInputElement>(null)

  const [form, setForm] = useState({
    nombre:    '',
    slug:      '',
    email:     '',
    plan:      'starter' as 'starter' | 'pro' | 'enterprise',
    suite_ids: [] as number[],
  })

  useEffect(() => {
    api.get('/suites').then((r) => setSuites(r.data)).catch(() => {})
  }, [])

  useEffect(() => {
    if (open) {
      setForm({ nombre: '', slug: '', email: '', plan: 'starter', suite_ids: [] })
      setError(null)
      setCreated(null)
      setCopied(false)
      setSearchSister('')
      setShowDropdown(false)
      setLinkedFrom(null)
      api.get<{ clients: AgentClientSuggestion[] }>('/system/agent-clients')
        .then((r) => setAgentClients(r.data?.clients ?? []))
        .catch(() => setAgentClients([]))
      setTimeout(() => firstRef.current?.focus(), 60)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  const slugify = (s: string) =>
    s.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')

  const handleNombre = (v: string) =>
    setForm((f) => ({ ...f, nombre: v, slug: slugify(v) }))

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
      const { data } = await api.post('/clientes', {
        nombre:    form.nombre,
        slug:      form.slug,
        email:     form.email || null,
        plan:      form.plan,
        suite_id:  form.suite_ids[0] ?? null,
        suite_ids: form.suite_ids,
      })
      setCreated(data)
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg ?? 'Error al crear la empresa')
    } finally {
      setSaving(false)
    }
  }

  const finishAndClose = () => {
    if (created) onCreated?.(created)
    onClose()
  }

  if (!open) return null

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 200,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 20,
    }}>
      {/* Backdrop */}
      <div
        onClick={finishAndClose}
        style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(6px)' }}
      />

      {/* Panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cliente-modal-title"
        style={{
          position: 'relative', zIndex: 1,
          background: 'var(--surface)',
          border: '1px solid var(--border-2)',
          borderRadius: 18,
          width: '100%', maxWidth: 480,
          boxShadow: '0 32px 64px rgba(0,0,0,0.5)',
          animation: 'modalIn 0.18s ease',
        }}
      >

        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '18px 22px 0',
        }}>
          <div>
            <div id="cliente-modal-title" style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-1)', letterSpacing: '-0.4px' }}>
              {created ? 'Empresa creada' : 'Nueva empresa'}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 2 }}>
              {created ? 'Admin temporal provisionado para el primer acceso' : 'Registrar en el ERP Manager'}
            </div>
          </div>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={finishAndClose}
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 8, padding: 6, cursor: 'pointer', display: 'flex', color: 'var(--text-2)' }}
          >
            <X size={14} strokeWidth={2} />
          </button>
        </div>

        {created ? (
          <div style={{ padding: '18px 22px 22px', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{
              padding: 14, borderRadius: 12,
              background: 'rgba(5,150,105,0.1)',
              border: '1px solid rgba(5,150,105,0.3)',
              display: 'flex', flexDirection: 'column', gap: 8,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, fontWeight: 600, color: '#34d399' }}>
                <ShieldCheck size={15} /> Acceso Admin Temporal — {created.nombre}
              </div>
              <div style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--text-2)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div>Portal: <span style={{ color: 'var(--text-1)' }}>{getPortalUrl(created.slug, created.suite?.slug, created.suites)}</span></div>
                <div>Email: <span style={{ color: 'var(--text-1)' }}>{created.admin_email ?? '—'}</span></div>
                <div>Clave: <span style={{ color: 'var(--text-1)' }}>{created.admin_temp_password ?? '—'}</span></div>
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-3)' }}>
                El cliente puede entrar con este admin temporal y luego crear sus propios usuarios y roles dentro de la suite.
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    const url = getPortalUrl(created.slug, created.suite?.slug, created.suites)
                    const txt = `Acceso ERP — ${created.nombre}\nPortal: ${url}\nUsuario admin: ${created.admin_email}\nClave temporal: ${created.admin_temp_password}`
                    navigator.clipboard.writeText(txt)
                    setCopied(true)
                    setTimeout(() => setCopied(false), 2000)
                  }}
                >
                  {copied ? <><CheckCircle size={12} style={{ color: '#22c55e' }} /> Copiado</> : <><Copy size={12} /> Copiar acceso</>}
                </button>
                <a
                  href={getPortalUrl(created.slug, created.suite?.slug, created.suites)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-ghost"
                  style={{ color: 'var(--accent)', borderColor: 'rgba(5,150,105,0.35)' }}
                >
                  <ExternalLink size={12} /> Abrir portal
                </a>
              </div>
              <button type="button" className="btn-primary" onClick={finishAndClose}>
                Listo
              </button>
            </div>
          </div>
        ) : (
        /* Form */
        <form onSubmit={handleSubmit} style={{ padding: '18px 22px 22px', display: 'flex', flexDirection: 'column', gap: 14 }}>

          {/* Sister-system autocomplete: Agent Manager */}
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
                        <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-1)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {c.nombre}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-3)' }}>
                          {c.slug}{c.email ? ` · ${c.email}` : ''}
                        </div>
                      </div>
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0,
                        fontSize: 10, fontWeight: 600, padding: '2px 7px', borderRadius: 99,
                        background: 'rgba(34,197,94,0.14)', color: '#4ade80',
                      }}>
                        <Bot size={11} /> Agents
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <FormField id="cm-nombre" label="Nombre de la empresa" required>
            <input
              id="cm-nombre"
              ref={firstRef}
              className="input"
              value={form.nombre}
              onChange={(e) => handleNombre(e.target.value)}
              placeholder="Ej: LicorLab S.R.L."
              required
            />
          </FormField>

          <FormField id="cm-slug" label="Slug / subdominio" hint={getDefaultHost(form.slug || 'slug')} required>
            <input
              id="cm-slug"
              className="input"
              value={form.slug}
              onChange={(e) => setForm((f) => ({ ...f, slug: slugify(e.target.value) }))}
              placeholder="licorlab"
              pattern="[a-z0-9-]+"
              title="Solo letras minúsculas, números y guiones"
              required
            />
          </FormField>

          <FormField id="cm-email" label="Email de contacto">
            <input
              id="cm-email"
              className="input"
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="contacto@empresa.com"
            />
          </FormField>

          <FormField id="cm-suites" label="Suites ERP (puedes elegir varias)">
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
                      cursor: 'pointer', transition: 'all 0.12s',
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
          </FormField>

          <FormField id="cm-plan" label="Plan">
            <select
              id="cm-plan"
              className="input"
              value={form.plan}
              onChange={(e) => setForm((f) => ({ ...f, plan: e.target.value as typeof form.plan }))}
            >
              <option value="starter">Starter</option>
              <option value="pro">Pro</option>
              <option value="enterprise">Enterprise</option>
            </select>
          </FormField>

          {error && (
            <div style={{ background: 'rgba(255,69,58,0.08)', border: '1px solid rgba(255,69,58,0.2)', borderRadius: 10, padding: '9px 14px', fontSize: 12, color: '#ff453a' }}>
              {error}
            </div>
          )}

          {/* Actions */}
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', paddingTop: 4 }}>
            <button type="button" className="btn-ghost" onClick={finishAndClose} style={{ padding: '8px 16px' }}>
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
        )}
      </div>
    </div>
  )
}

function FormField({ id, label, required, hint, children }: {
  id: string; label: string; required?: boolean; hint?: string; children: React.ReactNode
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      <label htmlFor={id} style={{ fontSize: 11, fontWeight: 600, letterSpacing: 0.3, textTransform: 'uppercase', color: 'var(--text-2)' }}>
        {label}{required && <span style={{ color: 'var(--accent)', marginLeft: 3 }}>*</span>}
      </label>
      {children}
      {hint && <div style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'monospace' }}>{hint}</div>}
    </div>
  )
}
