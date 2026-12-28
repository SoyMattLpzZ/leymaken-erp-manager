import { useState, useEffect } from 'react'
import { X, Loader2, Layers, CheckCircle, ExternalLink } from 'lucide-react'
import api from '@/api/client'
import type { Cliente, Suite, ClientePlan } from '@/types'
import { getPortalUrl } from '@/utils/portal'

interface Props {
  open: boolean
  initialClienteId?: number | null
  onClose: () => void
  onAssigned?: (c: Cliente) => void
}

export default function HabilitarSuiteModal({ open, initialClienteId, onClose, onAssigned }: Props) {
  const [clientes, setClientes]   = useState<Cliente[]>([])
  const [suites, setSuites]       = useState<Suite[]>([])
  const [loading, setLoading]     = useState(false)
  const [saving, setSaving]       = useState(false)
  const [error, setError]         = useState<string | null>(null)
  const [updated, setUpdated]     = useState<Cliente | null>(null)

  const [clienteId, setClienteId] = useState<string>('')
  const [suiteId, setSuiteId]     = useState<string>('')
  const [plan, setPlan]           = useState<ClientePlan>('starter')

  useEffect(() => {
    if (!open) return
    setLoading(true)
    setError(null)
    setUpdated(null)
    Promise.all([api.get('/clientes'), api.get('/suites')])
      .then(([cRes, sRes]) => {
        const list: Cliente[] = cRes.data ?? []
        const suiteList: Suite[] = sRes.data ?? []
        setClientes(list)
        setSuites(suiteList)

        const preselected = initialClienteId
          ? list.find((c) => c.id === initialClienteId)
          : list.find((c) => !c.suite_id && !c.is_demo) ?? list.find((c) => !c.is_demo) ?? list[0]

        if (preselected) {
          setClienteId(String(preselected.id))
          setSuiteId(preselected.suite_id ? String(preselected.suite_id) : (suiteList[0] ? String(suiteList[0].id) : ''))
          setPlan(preselected.plan)
        } else {
          setClienteId('')
          setSuiteId(suiteList[0] ? String(suiteList[0].id) : '')
          setPlan('starter')
        }
      })
      .catch(() => setError('No se pudieron cargar los clientes y suites.'))
      .finally(() => setLoading(false))
  }, [open, initialClienteId])

  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  const handleClienteChange = (idStr: string) => {
    setClienteId(idStr)
    const found = clientes.find((c) => String(c.id) === idStr)
    if (found) {
      if (found.suite_id) setSuiteId(String(found.suite_id))
      setPlan(found.plan)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!clienteId || !suiteId) return
    setError(null)
    setSaving(true)
    try {
      const { data } = await api.patch(`/clientes/${clienteId}`, {
        suite_id: Number(suiteId),
        plan,
      })
      setUpdated(data)
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg ?? 'No se pudo habilitar la suite.')
    } finally {
      setSaving(false)
    }
  }

  const finishAndClose = () => {
    if (updated) onAssigned?.(updated)
    onClose()
  }

  if (!open) return null

  const sortedClientes = [...clientes].sort((a, b) => {
    if (Boolean(a.suite_id) !== Boolean(b.suite_id)) return a.suite_id ? 1 : -1
    return a.nombre.localeCompare(b.nombre)
  })

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 210,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 20,
    }}>
      <div
        onClick={finishAndClose}
        style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(6px)' }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="habilitar-suite-title"
        style={{
          position: 'relative', zIndex: 1,
          background: 'var(--surface)',
          border: '1px solid var(--border-2)',
          borderRadius: 18,
          width: '100%', maxWidth: 460,
          boxShadow: 'var(--shadow-modal)',
          animation: 'modalIn 0.18s ease',
          overflow: 'hidden',
        }}
      >
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '18px 22px 14px',
          borderBottom: '1px solid var(--border)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <div style={{
              width: 30, height: 30, borderRadius: 8,
              background: 'rgba(34,197,94,0.14)', color: '#22c55e',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Layers size={15} />
            </div>
            <div>
              <div id="habilitar-suite-title" style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-1)' }}>
                {updated ? 'Suite habilitada' : 'Habilitar suite a cliente'}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-3)' }}>
                Asigna una suite ERP a un cliente registrado
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={finishAndClose}
            aria-label="Cerrar"
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', padding: 4 }}
          >
            <X size={17} />
          </button>
        </div>

        {loading ? (
          <div style={{ padding: '44px 20px', display: 'flex', justifyContent: 'center' }}>
            <Loader2 size={20} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent)' }} />
          </div>
        ) : updated ? (
          <div style={{ padding: '24px 22px', textAlign: 'center' }}>
            <CheckCircle size={40} color="#22c55e" style={{ margin: '0 auto 10px' }} />
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-1)', marginBottom: 4 }}>
              {updated.suite?.nombre ?? 'Suite'} habilitada para {updated.nombre}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 16 }}>
              Portal listo en <code style={{ color: 'var(--text-2)' }}>{getPortalUrl(updated.slug, updated.suite?.slug, updated.suites)}</code>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <a
                href={getPortalUrl(updated.slug, updated.suite?.slug, updated.suites)}
                target="_blank"
                rel="noreferrer"
                className="btn-primary"
                style={{ flex: 1 }}
              >
                Abrir portal <ExternalLink size={13} />
              </a>
              <button type="button" className="btn-secondary" onClick={finishAndClose} style={{ flex: 1 }}>
                Listo
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ padding: '18px 22px 22px', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 6 }}>
                Cliente *
              </label>
              <select
                className="input"
                value={clienteId}
                onChange={(e) => handleClienteChange(e.target.value)}
                required
              >
                <option value="">Selecciona un cliente...</option>
                {sortedClientes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} {c.suite ? `(${c.suite.nombre})` : '(Sin suite)'}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 10 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 6 }}>
                  Suite a habilitar *
                </label>
                <select
                  className="input"
                  value={suiteId}
                  onChange={(e) => setSuiteId(e.target.value)}
                  required
                >
                  <option value="">Selecciona suite...</option>
                  {suites.map((s) => (
                    <option key={s.id} value={s.id}>{s.nombre}</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 6 }}>
                  Plan
                </label>
                <select
                  className="input"
                  value={plan}
                  onChange={(e) => setPlan(e.target.value as ClientePlan)}
                >
                  <option value="starter">Starter</option>
                  <option value="pro">Pro</option>
                  <option value="enterprise">Enterprise</option>
                </select>
              </div>
            </div>

            {error && (
              <div style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.28)', borderRadius: 9, padding: '8px 12px', fontSize: 12, color: '#ef4444' }}>
                {error}
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, paddingTop: 4 }}>
              <button type="button" className="btn-secondary" onClick={onClose} style={{ flex: 1 }}>
                Cancelar
              </button>
              <button type="submit" className="btn-primary" disabled={saving || !clienteId || !suiteId} style={{ flex: 1 }}>
                {saving ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Layers size={14} />}
                {saving ? 'Habilitando...' : 'Habilitar suite'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
