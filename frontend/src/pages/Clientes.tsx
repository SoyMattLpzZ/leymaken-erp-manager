import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Loader2, Pencil, ExternalLink, Pause, Play } from 'lucide-react'
import api from '@/api/client'
import type { Cliente, ClienteStatus, Suite } from '@/types'
import { useUIStore } from '@/stores/uiStore'
import { getPortalHost, getPortalUrl } from '@/utils/portal'

const SUITE_BADGE: Record<string, string> = {
  commerce:     'badge-green',
  ecommerce:    'badge-green',
  construccion: 'badge-amber',
  agrimensura:  'badge-teal',
  prestamos:    'badge-violet',
  gerencia:     'badge-amber',
  booking:      'badge-sky',
}

export default function Clientes() {
  const [clientes, setClientes]       = useState<Cliente[]>([])
  const [suites, setSuites]           = useState<Suite[]>([])
  const [search, setSearch]           = useState('')
  const [suiteFilter, setSuiteFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading]         = useState(true)
  const [error, setError]             = useState<string | null>(null)
  const [togglingId, setTogglingId]   = useState<number | null>(null)
  const navigate                      = useNavigate()
  const clienteModal                  = useUIStore((s) => s.clienteModal)

  const togglePause = async (c: Cliente) => {
    const nextStatus: ClienteStatus = c.status === 'suspendido' ? 'activo' : 'suspendido'
    setTogglingId(c.id)
    setError(null)
    try {
      const { data } = await api.patch(`/clientes/${c.id}`, { status: nextStatus })
      setClientes((prev) => prev.map((item) => (item.id === c.id ? data : item)))
    } catch {
      setError(`No se pudo ${nextStatus === 'suspendido' ? 'pausar' : 'activar'} "${c.nombre}".`)
    } finally {
      setTogglingId(null)
    }
  }

  const load = useCallback(() => {
    setError(null)
    return Promise.all([api.get('/clientes'), api.get('/suites')])
      .then(([c, s]) => {
        setClientes(c.data)
        setSuites(s.data)
      })
      .catch(() => setError('No se pudieron cargar los clientes. Intenta de nuevo.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  // Refresh list when modal closes after a creation
  const prevModal = useRef(clienteModal)
  useEffect(() => {
    if (prevModal.current && !clienteModal) load()
    prevModal.current = clienteModal
  }, [clienteModal, load])

  const filtered = clientes.filter((c) => {
    const q = search.toLowerCase()
    const matchText = !q ||
      c.nombre.toLowerCase().includes(q) ||
      c.slug.toLowerCase().includes(q) ||
      (c.email?.toLowerCase().includes(q) ?? false)
    const matchSuite  = !suiteFilter || (suiteFilter === 'none' ? !c.suite : c.suite?.slug === suiteFilter)
    const matchStatus = !statusFilter || c.status === statusFilter
    return matchText && matchSuite && matchStatus
  })

  const hasFilters = Boolean(search || suiteFilter || statusFilter)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-1)', margin: 0, letterSpacing: '-0.5px' }}>
            Clientes &amp; Suites
          </h1>
          <p style={{ fontSize: 12, color: 'var(--text-3)', margin: '3px 0 0' }}>
            {clientes.length} empresas y suites asignadas
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 320 }}>
          <Search size={13} strokeWidth={1.75} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} />
          <input
            className="input"
            style={{ paddingLeft: 32 }}
            placeholder="Buscar empresa..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input"
          aria-label="Filtrar por suite"
          style={{ width: 'auto', minWidth: 150 }}
          value={suiteFilter}
          onChange={(e) => setSuiteFilter(e.target.value)}
        >
          <option value="">Todas las suites</option>
          <option value="none">Sin suite</option>
          {suites.map((s) => (
            <option key={s.id} value={s.slug}>{s.nombre}</option>
          ))}
        </select>
        <select
          className="input"
          aria-label="Filtrar por estado"
          style={{ width: 'auto', minWidth: 140 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">Todos los estados</option>
          <option value="activo">Activo</option>
          <option value="trial">Trial</option>
          <option value="config">Config</option>
          <option value="suspendido">Suspendido</option>
        </select>
      </div>

      {error && (
        <div style={{ background: 'rgba(255,69,58,0.08)', border: '1px solid rgba(255,69,58,0.2)', borderRadius: 10, padding: '10px 14px', fontSize: 12, color: '#ff453a', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span>{error}</span>
          <button className="btn-ghost" onClick={load}>Reintentar</button>
        </div>
      )}

      {/* Table */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 60 }}>
          <Loader2 size={20} style={{ animation: 'spin 1s linear infinite', color: 'var(--text-3)' }} />
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          {filtered.length === 0 ? (
            <div style={{ padding: '44px 20px', textAlign: 'center', color: 'var(--text-3)', fontSize: 12 }}>
              {hasFilters ? 'Sin resultados para los filtros seleccionados' : 'No hay empresas registradas'}
            </div>
          ) : (
            <div className="table-scroll">
              <table style={{ width: '100%', minWidth: 680, borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr>
                    <th className="table-header">Empresa</th>
                    <th className="table-header">Suite</th>
                    <th className="table-header">Subdominio</th>
                    <th className="table-header">Plan</th>
                    <th className="table-header">Base de datos</th>
                    <th className="table-header">Estado</th>
                    <th className="table-header" style={{ textAlign: 'right' }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((c) => (
                    <tr
                      key={c.id}
                      className="table-row"
                      style={{ cursor: 'pointer' }}
                      onClick={() => navigate(`/clientes/${c.id}`)}
                    >
                      <td style={{ padding: '11px 20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{
                            width: 30, height: 30, borderRadius: '50%', flexShrink: 0,
                            background: 'var(--surface-2)', border: '1px solid var(--border)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: 10, fontWeight: 600, color: 'var(--text-2)',
                          }}>
                            {c.nombre.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-1)', letterSpacing: '-0.1px' }}>{c.nombre}</span>
                              {c.is_demo && <span className="badge badge-violet" style={{ fontSize: 9, padding: '1px 6px' }}>DEMO</span>}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 1 }}>{c.email ?? '—'}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '11px 20px' }}>
                        {c.suite
                          ? <span className={`badge ${SUITE_BADGE[c.suite.slug] ?? 'badge-gray'}`}>{c.suite.nombre}</span>
                          : <span style={{ color: 'var(--text-3)', fontSize: 12 }}>—</span>
                        }
                      </td>
                      <td style={{ padding: '11px 20px', color: 'var(--text-2)', fontFamily: 'monospace', fontSize: 12 }}>
                        {getPortalHost(c.slug, c.suite?.slug)}
                      </td>
                      <td style={{ padding: '11px 20px', color: 'var(--text-2)', fontSize: 12, textTransform: 'capitalize' }}>
                        {c.plan}
                      </td>
                      <td style={{ padding: '11px 20px' }}>
                        {c.db_name
                          ? <span style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--text-2)' }}>{c.db_name}</span>
                          : <span style={{ color: 'var(--text-3)', fontSize: 12 }}>sin DB</span>
                        }
                      </td>
                      <td style={{ padding: '11px 20px' }}>
                        <StatusBadge status={c.status} />
                      </td>
                      <td style={{ padding: '11px 20px', textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="btn-ghost"
                            onClick={() => navigate(`/clientes/${c.id}?edit=1`)}
                            title="Editar empresa"
                            aria-label={`Editar ${c.nombre}`}
                          >
                            <Pencil size={12} strokeWidth={1.75} />
                            Editar
                          </button>
                          <a
                            href={getPortalUrl(c.slug, c.suite?.slug)}
                            target="_blank"
                            rel="noreferrer"
                            className="btn-ghost"
                            title={`Abrir portal de ${c.suite?.nombre ?? 'ERP'}`}
                            aria-label={`Abrir portal de ${c.suite?.nombre ?? 'ERP'} para ${c.nombre}`}
                            style={{ color: 'var(--accent)', borderColor: 'rgba(5,150,105,0.35)' }}
                          >
                            <ExternalLink size={12} strokeWidth={1.75} />
                            Portal
                          </a>
                          <button
                            type="button"
                            className="btn-ghost"
                            disabled={togglingId === c.id}
                            onClick={() => togglePause(c)}
                            title={c.status === 'suspendido' ? 'Activar empresa' : 'Pausar empresa'}
                            aria-label={`${c.status === 'suspendido' ? 'Activar' : 'Pausar'} ${c.nombre}`}
                            style={
                              c.status === 'suspendido'
                                ? { color: '#22c55e', borderColor: 'rgba(34,197,94,0.35)' }
                                : { color: '#f59e0b', borderColor: 'rgba(245,158,11,0.35)' }
                            }
                          >
                            {togglingId === c.id ? (
                              <Loader2 size={12} style={{ animation: 'spin 1s linear infinite' }} />
                            ) : c.status === 'suspendido' ? (
                              <Play size={12} strokeWidth={1.75} />
                            ) : (
                              <Pause size={12} strokeWidth={1.75} />
                            )}
                            {c.status === 'suspendido' ? 'Activar' : 'Pausar'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function StatusBadge({ status }: { status: ClienteStatus }) {
  const map: Record<ClienteStatus, string> = {
    activo:     'badge-green',
    trial:      'badge-amber',
    config:     'badge-blue',
    suspendido: 'badge-red',
  }
  return <span className={`badge ${map[status]}`}>{status}</span>
}
