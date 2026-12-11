import { useState, useEffect, useRef } from 'react'
import { X, Loader2 } from 'lucide-react'
import api from '@/api/client'
import type { Suite, Cliente } from '@/types'

interface Props {
  open: boolean
  onClose: () => void
  onCreated?: (c: Cliente) => void
}

export default function ClienteModal({ open, onClose, onCreated }: Props) {
  const [suites, setSuites]   = useState<Suite[]>([])
  const [saving, setSaving]   = useState(false)
  const [error, setError]     = useState<string | null>(null)
  const firstRef              = useRef<HTMLInputElement>(null)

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
      onCreated?.(data)
      onClose()
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg ?? 'Error al crear la empresa')
    } finally {
      setSaving(false)
    }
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
        onClick={onClose}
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
              Nueva empresa
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 2 }}>
              Registrar en el ERP Manager
            </div>
          </div>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={onClose}
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 8, padding: 6, cursor: 'pointer', display: 'flex', color: 'var(--text-2)' }}
          >
            <X size={14} strokeWidth={2} />
          </button>
        </div>

        {/* Form */}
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
            <button type="button" className="btn-ghost" onClick={onClose} style={{ padding: '8px 16px' }}>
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
