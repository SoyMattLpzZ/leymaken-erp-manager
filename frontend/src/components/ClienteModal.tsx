import { useState, useEffect, useRef } from 'react'
import { X, Loader2, Copy, CheckCircle, ExternalLink, ShieldCheck } from 'lucide-react'
import api from '@/api/client'
import type { Suite, Cliente } from '@/types'
import { getPortalUrl } from '@/utils/portal'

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
  const firstRef                = useRef<HTMLInputElement>(null)

  const [form, setForm] = useState({
    nombre:   '',
    slug:     '',
    email:    '',
    plan:     'starter' as 'starter' | 'pro' | 'enterprise',
    suite_id: '' as string,
  })

  useEffect(() => {
    api.get('/suites').then((r) => setSuites(r.data)).catch(() => {})
  }, [])

  useEffect(() => {
    if (open) {
      setForm({ nombre: '', slug: '', email: '', plan: 'starter', suite_id: '' })
      setError(null)
      setCreated(null)
      setCopied(false)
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSaving(true)
    try {
      const { data } = await api.post('/clientes', {
        nombre:   form.nombre,
        slug:     form.slug,
        email:    form.email || null,
        plan:     form.plan,
        suite_id: form.suite_id !== '' ? Number(form.suite_id) : null,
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
                <div>Portal: <span style={{ color: 'var(--text-1)' }}>{getPortalUrl(created.slug, created.suite?.slug)}</span></div>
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
                    const url = getPortalUrl(created.slug, created.suite?.slug)
                    const txt = `Acceso ERP — ${created.nombre}\nPortal: ${url}\nUsuario admin: ${created.admin_email}\nClave temporal: ${created.admin_temp_password}`
                    navigator.clipboard.writeText(txt)
                    setCopied(true)
                    setTimeout(() => setCopied(false), 2000)
                  }}
                >
                  {copied ? <><CheckCircle size={12} style={{ color: '#22c55e' }} /> Copiado</> : <><Copy size={12} /> Copiar acceso</>}
                </button>
                <a
                  href={getPortalUrl(created.slug, created.suite?.slug)}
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

          <FormField id="cm-slug" label="Slug / subdominio" hint={`${form.slug || 'slug'}.leymaken.com`} required>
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

          <div className="two-col-grid" style={{ gap: 10 }}>
            <FormField id="cm-suite" label="Suite ERP">
              <select
                id="cm-suite"
                className="input"
                value={form.suite_id}
                onChange={(e) => setForm((f) => ({ ...f, suite_id: e.target.value }))}
              >
                <option value="">Sin asignar</option>
                {suites.map((s) => (
                  <option key={s.id} value={s.id}>{s.nombre}</option>
                ))}
              </select>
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
          </div>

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
