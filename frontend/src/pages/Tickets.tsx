import { useEffect, useState } from 'react'
import { LifeBuoy, Plus, RefreshCw, Search, Send, CheckCircle2, Clock, AlertCircle, Trash2, X } from 'lucide-react'
import api from '@/api/client'
import type { Cliente } from '@/types'

interface SupportTicket {
  id: number
  company_id: number | null
  cliente_nombre?: string | null
  cliente_slug?: string | null
  suite: string | null
  module: string | null
  user_email: string | null
  subject: string
  message: string
  status: 'open' | 'in_progress' | 'resolved' | 'closed'
  priority: 'low' | 'medium' | 'high' | 'urgent'
  reply: string | null
  replied_at: string | null
  resolved_at: string | null
  created_at: string
}

const STATUS_META: Record<SupportTicket['status'], { label: string; cls: string }> = {
  open:        { label: 'Abierto',    cls: 'badge-red' },
  in_progress: { label: 'En proceso', cls: 'badge-amber' },
  resolved:    { label: 'Resuelto',   cls: 'badge-green' },
  closed:      { label: 'Cerrado',    cls: 'badge-gray' },
}

const PRIORITY_META: Record<SupportTicket['priority'], { label: string; cls: string }> = {
  urgent: { label: 'Urgente', cls: 'badge-red' },
  high:   { label: 'Alta',    cls: 'badge-amber' },
  medium: { label: 'Media',   cls: 'badge-blue' },
  low:    { label: 'Baja',    cls: 'badge-gray' },
}

export default function Tickets() {
  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [counts, setCounts] = useState({ total: 0, open: 0, in_progress: 0, resolved: 0 })
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState('all')
  const [search, setSearch] = useState('')

  const [selected, setSelected] = useState<SupportTicket | null>(null)
  const [replyText, setReplyText] = useState('')
  const [saving, setSaving] = useState(false)

  const [newOpen, setNewOpen] = useState(false)
  const [newForm, setNewForm] = useState({
    company_id: '',
    suite: '',
    module: '',
    user_email: '',
    subject: '',
    message: '',
    priority: 'medium',
  })

  const load = async () => {
    setLoading(true)
    try {
      const [tRes, cRes] = await Promise.all([
        api.get('/tickets', { params: { status: statusFilter, priority: priorityFilter, q: search || undefined } }),
        api.get('/clientes'),
      ])
      setTickets(tRes.data.tickets ?? [])
      setCounts(tRes.data.counts ?? { total: 0, open: 0, in_progress: 0, resolved: 0 })
      setClientes(Array.isArray(cRes.data) ? cRes.data : cRes.data.data ?? [])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [statusFilter, priorityFilter])

  const openTicket = (t: SupportTicket) => {
    setSelected(t)
    setReplyText(t.reply ?? '')
  }

  const updateTicket = async (id: number, patch: Partial<SupportTicket>) => {
    setSaving(true)
    try {
      const res = await api.patch(`/tickets/${id}`, patch)
      setSelected((prev) => (prev && prev.id === id ? { ...prev, ...res.data } : prev))
      await load()
    } finally {
      setSaving(false)
    }
  }

  const deleteTicket = async (id: number) => {
    if (!confirm('¿Eliminar este ticket?')) return
    await api.delete(`/tickets/${id}`)
    if (selected?.id === id) setSelected(null)
    await load()
  }

  const createTicket = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newForm.subject.trim() || !newForm.message.trim()) return
    setSaving(true)
    try {
      await api.post('/tickets', {
        ...newForm,
        company_id: newForm.company_id ? Number(newForm.company_id) : null,
      })
      setNewOpen(false)
      setNewForm({ company_id: '', suite: '', module: '', user_email: '', subject: '', message: '', priority: 'medium' })
      await load()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 21, fontWeight: 700, color: 'var(--text-1)', margin: 0, letterSpacing: '-0.5px' }}>
            Tickets de Soporte
          </h1>
          <p style={{ fontSize: 12, color: 'var(--text-3)', margin: '4px 0 0' }}>
            Seguimiento y resolución de incidencias reportadas desde las suites ERP
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn-secondary" onClick={load} style={{ gap: 6, fontSize: 12 }}>
            <RefreshCw size={12} /> Actualizar
          </button>
          <button className="btn-primary" onClick={() => setNewOpen(true)} style={{ gap: 6, fontSize: 12 }}>
            <Plus size={13} /> Nuevo ticket
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="kpi-grid">
        <div className="card">
          <div style={{ fontSize: 11, color: 'var(--text-3)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <AlertCircle size={13} /> Abiertos
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, color: '#f87171', marginTop: 6 }}>{counts.open}</div>
        </div>
        <div className="card">
          <div style={{ fontSize: 11, color: 'var(--text-3)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Clock size={13} /> En proceso
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, color: '#fbbf24', marginTop: 6 }}>{counts.in_progress}</div>
        </div>
        <div className="card">
          <div style={{ fontSize: 11, color: 'var(--text-3)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <CheckCircle2 size={13} /> Resueltos
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, color: '#34d399', marginTop: 6 }}>{counts.resolved}</div>
        </div>
        <div className="card">
          <div style={{ fontSize: 11, color: 'var(--text-3)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <LifeBuoy size={13} /> Total
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--text-1)', marginTop: 6 }}>{counts.total}</div>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 340 }}>
          <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} />
          <input
            className="input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Buscar asunto, cliente o correo..."
            style={{ paddingLeft: 30, width: '100%' }}
          />
        </div>
        <select className="input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ width: 150 }}>
          <option value="all">Todos los estados</option>
          <option value="open">Abiertos</option>
          <option value="in_progress">En proceso</option>
          <option value="resolved">Resueltos</option>
          <option value="closed">Cerrados</option>
        </select>
        <select className="input" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} style={{ width: 150 }}>
          <option value="all">Todas prioridades</option>
          <option value="urgent">Urgente</option>
          <option value="high">Alta</option>
          <option value="medium">Media</option>
          <option value="low">Baja</option>
        </select>
      </div>

      {/* Tickets Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>#</th>
                <th>Asunto</th>
                <th>Cliente / Suite</th>
                <th>Prioridad</th>
                <th>Estado</th>
                <th>Fecha</th>
                <th style={{ textAlign: 'right' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'var(--text-3)' }}>Cargando tickets...</td></tr>
              ) : tickets.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 36, color: 'var(--text-3)' }}>No hay tickets registrados.</td></tr>
              ) : (
                tickets.map((t) => {
                  const st = STATUS_META[t.status] ?? STATUS_META.open
                  const pr = PRIORITY_META[t.priority] ?? PRIORITY_META.medium
                  return (
                    <tr key={t.id} onClick={() => openTicket(t)} style={{ cursor: 'pointer' }}>
                      <td style={{ fontFamily: 'monospace', color: 'var(--text-3)' }}>#{t.id}</td>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text-1)' }}>{t.subject}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-3)' }}>{t.user_email || '—'}{t.module ? ` · ${t.module}` : ''}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 500, color: 'var(--text-1)' }}>{t.cliente_nombre || 'General'}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-3)' }}>{t.suite || '—'}</div>
                      </td>
                      <td><span className={`badge ${pr.cls}`}>{pr.label}</span></td>
                      <td><span className={`badge ${st.cls}`}>{st.label}</span></td>
                      <td style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'monospace' }}>
                        {new Date(t.created_at).toLocaleDateString('es-DO')}
                      </td>
                      <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                        <button className="btn-ghost" onClick={() => openTicket(t)} style={{ fontSize: 11 }}>Gestionar</button>
                        <button className="btn-ghost" onClick={() => deleteTicket(t.id)} aria-label="Eliminar" style={{ color: '#f87171' }}>
                          <Trash2 size={12} />
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ticket Detail & Reply Modal */}
      {selected && (
        <div
          onClick={() => setSelected(null)}
          style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
        >
          <div className="card" onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: 600, maxHeight: '90vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'monospace' }}>
                  Ticket #{selected.id} · {selected.cliente_nombre || 'General'} {selected.suite ? `(${selected.suite})` : ''}
                </div>
                <h2 style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-1)', margin: '4px 0 0' }}>{selected.subject}</h2>
              </div>
              <button className="btn-ghost" onClick={() => setSelected(null)} aria-label="Cerrar"><X size={15} /></button>
            </div>

            <div style={{ padding: 12, borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--border)', fontSize: 13, color: 'var(--text-1)', whiteSpace: 'pre-wrap' }}>
              {selected.message}
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 11, color: 'var(--text-3)', display: 'block', marginBottom: 4 }}>Estado</label>
                <select
                  className="input"
                  value={selected.status}
                  onChange={(e) => updateTicket(selected.id, { status: e.target.value as SupportTicket['status'] })}
                  style={{ width: '100%' }}
                >
                  <option value="open">Abierto</option>
                  <option value="in_progress">En proceso</option>
                  <option value="resolved">Resuelto</option>
                  <option value="closed">Cerrado</option>
                </select>
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 11, color: 'var(--text-3)', display: 'block', marginBottom: 4 }}>Prioridad</label>
                <select
                  className="input"
                  value={selected.priority}
                  onChange={(e) => updateTicket(selected.id, { priority: e.target.value as SupportTicket['priority'] })}
                  style={{ width: '100%' }}
                >
                  <option value="low">Baja</option>
                  <option value="medium">Media</option>
                  <option value="high">Alta</option>
                  <option value="urgent">Urgente</option>
                </select>
              </div>
            </div>

            <div>
              <label style={{ fontSize: 11, color: 'var(--text-3)', display: 'block', marginBottom: 4 }}>Respuesta / Solución para el cliente</label>
              <textarea
                className="input"
                rows={4}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Escribe la respuesta o solución aplicada..."
                style={{ width: '100%' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                className="btn-secondary"
                disabled={saving}
                onClick={() => updateTicket(selected.id, { reply: replyText, status: 'in_progress' })}
              >
                <Send size={12} /> Guardar respuesta
              </button>
              <button
                className="btn-primary"
                disabled={saving}
                onClick={() => updateTicket(selected.id, { reply: replyText, status: 'resolved' })}
              >
                <CheckCircle2 size={13} /> Responder y Resolver
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Ticket Modal */}
      {newOpen && (
        <div
          onClick={() => setNewOpen(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
        >
          <form className="card" onSubmit={createTicket} onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: 520, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: 'var(--text-1)' }}>Registrar Ticket Manual</h2>
              <button type="button" className="btn-ghost" onClick={() => setNewOpen(false)}><X size={15} /></button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ fontSize: 11, color: 'var(--text-3)' }}>Cliente</label>
                <select className="input" value={newForm.company_id} onChange={(e) => setNewForm({ ...newForm, company_id: e.target.value })} style={{ width: '100%', marginTop: 4 }}>
                  <option value="">General</option>
                  {clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize: 11, color: 'var(--text-3)' }}>Prioridad</label>
                <select className="input" value={newForm.priority} onChange={(e) => setNewForm({ ...newForm, priority: e.target.value })} style={{ width: '100%', marginTop: 4 }}>
                  <option value="low">Baja</option>
                  <option value="medium">Media</option>
                  <option value="high">Alta</option>
                  <option value="urgent">Urgente</option>
                </select>
              </div>
            </div>

            <div>
              <label style={{ fontSize: 11, color: 'var(--text-3)' }}>Asunto *</label>
              <input required className="input" value={newForm.subject} onChange={(e) => setNewForm({ ...newForm, subject: e.target.value })} style={{ width: '100%', marginTop: 4 }} />
            </div>

            <div>
              <label style={{ fontSize: 11, color: 'var(--text-3)' }}>Descripción del problema *</label>
              <textarea required rows={4} className="input" value={newForm.message} onChange={(e) => setNewForm({ ...newForm, message: e.target.value })} style={{ width: '100%', marginTop: 4 }} />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn-secondary" onClick={() => setNewOpen(false)}>Cancelar</button>
              <button type="submit" className="btn-primary" disabled={saving}>Crear ticket</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
