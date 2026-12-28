import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search, Loader2, Pencil, ExternalLink, Pause, Play,
  Layers, Building2, Plus,
} from 'lucide-react'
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

const AVATAR_COLORS = [
  '#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#06b6d4', '#ec4899', '#14b8a6',
]
function avatarColor(name: string) {
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) & 0xffff
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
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

  const openClienteModal = useUIStore((s) => s.openClienteModal)
  const openSuiteModal   = useUIStore((s) => s.openSuiteModal)
  const refreshTick      = useUIStore((s) => s.refreshTick)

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

  useEffect(() => { load() }, [load, refreshTick])

  const getClienteSuites = (c: Cliente) =>
    (c.suites && c.suites.length > 0) ? c.suites : (c.suite ? [c.suite] : [])

  const filtered = clientes.filter((c) => {
    const q = search.toLowerCase()
    const cSuites = getClienteSuites(c)
    const matchText = !q ||
      c.nombre.toLowerCase().includes(q) ||
      c.slug.toLowerCase().includes(q) ||
      (c.email?.toLowerCase().includes(q) ?? false) ||
      cSuites.some((s) => s.nombre.toLowerCase().includes(q))
    const matchSuite  = !suiteFilter || (suiteFilter === 'none' ? cSuites.length === 0 : cSuites.some((s) => s.slug === suiteFilter))
    const matchStatus = !statusFilter || c.status === statusFilter
    return matchText && matchSuite && matchStatus
  })

  const enabledSuites = filtered.flatMap((c) =>
    getClienteSuites(c)
      .filter((s) => !suiteFilter || suiteFilter === 'none' || s.slug === suiteFilter)
      .map((s) => ({ cliente: c, suite: s }))
  )
  const hasFilters = Boolean(search || suiteFilter || statusFilter)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-1)', margin: 0, letterSpacing: '-0.5px' }}>
            Clientes &amp; Suites
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-3)', margin: '3px 0 0' }}>
            {enabledSuites.length} suites habilitadas · {clientes.length} clientes registrados
          </p>
        </div>

        {/* Search & Filters */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <div style={{ position: 'relative', minWidth: 210 }}>
            <Search size={13} strokeWidth={1.75} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} />
            <input
              className="input"
              style={{ paddingLeft: 32, paddingTop: 7, paddingBottom: 7, fontSize: 13 }}
              placeholder="Buscar cliente o suite..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="input"
            aria-label="Filtrar por suite"
            style={{ width: 'auto', minWidth: 145, paddingTop: 7, paddingBottom: 7, fontSize: 13 }}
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
            style={{ width: 'auto', minWidth: 135, paddingTop: 7, paddingBottom: 7, fontSize: 13 }}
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
      </div>

      {error && (
        <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 12, padding: '10px 14px', fontSize: 12.5, color: '#ef4444', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span>{error}</span>
          <button className="btn-ghost" onClick={load}>Reintentar</button>
        </div>
      )}

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 80 }}>
          <Loader2 size={22} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent)' }} />
        </div>
      ) : (
        <>
          {/* ── SECCION 1 (ARRIBA): SUITES HABILITADAS ─────────────────────── */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{
              padding: '14px 20px',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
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
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-1)', letterSpacing: '-0.2px' }}>
                    Suites habilitadas
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-3)' }}>
                    {enabledSuites.length} {enabledSuites.length === 1 ? 'entorno activo' : 'entornos activos'} vinculados a clientes
                  </div>
                </div>
              </div>
              <button className="btn-primary" onClick={() => openSuiteModal()} style={{ padding: '6px 12px', fontSize: 12 }}>
                <Plus size={13} strokeWidth={2.3} />
                Habilitar suite
              </button>
            </div>

            {enabledSuites.length === 0 ? (
              <div style={{ padding: '36px 20px', textAlign: 'center', color: 'var(--text-3)', fontSize: 12.5 }}>
                {hasFilters ? 'No hay suites habilitadas con estos filtros.' : 'Aún no hay suites habilitadas. Selecciona un cliente para habilitar su primera suite.'}
              </div>
            ) : (
              <div className="table-scroll">
                <table style={{ width: '100%', minWidth: 700, borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr>
                      <th className="table-header">Suite</th>
                      <th className="table-header">Cliente</th>
                      <th className="table-header">Subdominio</th>
                      <th className="table-header">Base de datos</th>
                      <th className="table-header">Estado</th>
                      <th className="table-header" style={{ textAlign: 'right' }}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {enabledSuites.map(({ cliente: c, suite: s }) => (
                      <tr
                        key={`suite-${c.id}-${s.id}`}
                        className="table-row"
                        style={{ cursor: 'pointer' }}
                        onClick={() => navigate(`/clientes/${c.id}`)}
                      >
                        <td style={{ padding: '12px 20px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span className={`badge ${SUITE_BADGE[s.slug] ?? 'badge-gray'}`}>
                              {s.nombre}
                            </span>
                            {c.is_demo && (
                              <span className="badge badge-violet" style={{ fontSize: 9.5, padding: '1px 6px' }}>
                                DEMO
                              </span>
                            )}
                          </div>
                        </td>
                        <td style={{ padding: '12px 20px' }}>
                          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)' }}>{c.nombre}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-3)', textTransform: 'capitalize' }}>Plan {c.plan}</div>
                        </td>
                        <td style={{ padding: '12px 20px', color: 'var(--text-2)', fontFamily: 'monospace', fontSize: 12 }}>
                          {getPortalHost(c.slug, s.slug, c.suites)}
                        </td>
                        <td style={{ padding: '12px 20px' }}>
                          {c.db_name
                            ? <span style={{ fontFamily: 'monospace', fontSize: 11.5, color: 'var(--text-2)' }}>{c.db_name}</span>
                            : <span style={{ color: 'var(--text-3)', fontSize: 12 }}>sin DB</span>
                          }
                        </td>
                        <td style={{ padding: '12px 20px' }}>
                          <StatusBadge status={c.status} />
                        </td>
                        <td style={{ padding: '12px 20px', textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end' }}>
                            <a
                              href={getPortalUrl(c.slug, s.slug, c.suites)}
                              target="_blank"
                              rel="noreferrer"
                              className="btn-ghost"
                              title={`Abrir portal de ${s.nombre}`}
                              style={{ color: 'var(--accent)', borderColor: 'rgba(34,197,94,0.35)' }}
                            >
                              <ExternalLink size={12} strokeWidth={1.8} />
                              Portal
                            </a>
                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={() => navigate(`/clientes/${c.id}?edit=1`)}
                              title="Editar configuración"
                            >
                              <Pencil size={12} strokeWidth={1.8} />
                              Editar
                            </button>
                            <button
                              type="button"
                              className="btn-ghost"
                              disabled={togglingId === c.id}
                              onClick={() => togglePause(c)}
                              style={
                                c.status === 'suspendido'
                                  ? { color: '#22c55e', borderColor: 'rgba(34,197,94,0.35)' }
                                  : { color: '#f59e0b', borderColor: 'rgba(245,158,11,0.35)' }
                              }
                            >
                              {togglingId === c.id ? (
                                <Loader2 size={12} style={{ animation: 'spin 1s linear infinite' }} />
                              ) : c.status === 'suspendido' ? (
                                <Play size={12} strokeWidth={1.8} />
                              ) : (
                                <Pause size={12} strokeWidth={1.8} />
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

          {/* ── SECCION 2 (ABAJO): LISTADO DE CLIENTES CREADOS ─────────────── */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{
              padding: '14px 20px',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <div style={{
                  width: 30, height: 30, borderRadius: 8,
                  background: 'rgba(59,130,246,0.14)', color: '#3b82f6',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <Building2 size={15} />
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-1)', letterSpacing: '-0.2px' }}>
                    Clientes registrados
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-3)' }}>
                    {filtered.length} {filtered.length === 1 ? 'cliente' : 'clientes'} en el directorio comercial
                  </div>
                </div>
              </div>
              <button className="btn-secondary" onClick={openClienteModal} style={{ padding: '6px 12px', fontSize: 12 }}>
                <Building2 size={13} strokeWidth={1.9} />
                Nuevo cliente
              </button>
            </div>

            {filtered.length === 0 ? (
              <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-3)', fontSize: 12.5 }}>
                {hasFilters ? 'Sin clientes para los filtros seleccionados.' : 'No hay clientes creados todavía.'}
              </div>
            ) : (
              <div className="table-scroll">
                <table style={{ width: '100%', minWidth: 680, borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr>
                      <th className="table-header">Cliente</th>
                      <th className="table-header">Identificador</th>
                      <th className="table-header">Suite asignada</th>
                      <th className="table-header">Plan</th>
                      <th className="table-header">Estado</th>
                      <th className="table-header" style={{ textAlign: 'right' }}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((c) => {
                      const bg = avatarColor(c.nombre)
                      return (
                        <tr
                          key={`client-${c.id}`}
                          className="table-row"
                          style={{ cursor: 'pointer' }}
                          onClick={() => navigate(`/clientes/${c.id}`)}
                        >
                          <td style={{ padding: '11px 20px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <div style={{
                                width: 32, height: 32, borderRadius: 10, flexShrink: 0,
                                background: `${bg}22`, border: `1px solid ${bg}44`,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                fontSize: 11, fontWeight: 700, color: bg,
                              }}>
                                {c.nombre.slice(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)' }}>{c.nombre}</span>
                                  {c.is_demo && <span className="badge badge-violet" style={{ fontSize: 9.5, padding: '1px 6px' }}>DEMO</span>}
                                </div>
                                <div style={{ fontSize: 11.5, color: 'var(--text-3)', marginTop: 1 }}>{c.email ?? 'Sin correo'}</div>
                              </div>
                            </div>
                          </td>
                          <td style={{ padding: '11px 20px', fontFamily: 'monospace', fontSize: 12, color: 'var(--text-2)' }}>
                            {c.slug}
                          </td>
                          <td style={{ padding: '11px 20px' }} onClick={(e) => e.stopPropagation()}>
                            {getClienteSuites(c).length > 0 ? (
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                                {getClienteSuites(c).map((s) => (
                                  <span key={s.id} className={`badge ${SUITE_BADGE[s.slug] ?? 'badge-gray'}`}>
                                    {s.nombre}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <button
                                type="button"
                                className="btn-ghost"
                                onClick={() => openSuiteModal(c.id)}
                                style={{ padding: '3px 9px', fontSize: 11.5, color: 'var(--accent)', borderColor: 'rgba(34,197,94,0.35)' }}
                              >
                                <Plus size={11} /> Habilitar suite
                              </button>
                            )}
                          </td>
                          <td style={{ padding: '11px 20px', color: 'var(--text-2)', fontSize: 12, textTransform: 'capitalize' }}>
                            {c.plan}
                          </td>
                          <td style={{ padding: '11px 20px' }}>
                            <StatusBadge status={c.status} />
                          </td>
                          <td style={{ padding: '11px 20px', textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end' }}>
                              <button
                                type="button"
                                className="btn-ghost"
                                onClick={() => openSuiteModal(c.id)}
                                title={c.suite ? 'Cambiar suite' : 'Habilitar suite'}
                              >
                                <Layers size={12} strokeWidth={1.8} />
                                {c.suite ? 'Suite' : 'Habilitar'}
                              </button>
                              <button
                                type="button"
                                className="btn-ghost"
                                onClick={() => navigate(`/clientes/${c.id}?edit=1`)}
                                title="Editar cliente"
                              >
                                <Pencil size={12} strokeWidth={1.8} />
                                Editar
                              </button>
                              <button
                                type="button"
                                className="btn-ghost"
                                disabled={togglingId === c.id}
                                onClick={() => togglePause(c)}
                                style={
                                  c.status === 'suspendido'
                                    ? { color: '#22c55e', borderColor: 'rgba(34,197,94,0.35)' }
                                    : { color: '#f59e0b', borderColor: 'rgba(245,158,11,0.35)' }
                                }
                              >
                                {togglingId === c.id ? (
                                  <Loader2 size={12} style={{ animation: 'spin 1s linear infinite' }} />
                                ) : c.status === 'suspendido' ? (
                                  <Play size={12} strokeWidth={1.8} />
                                ) : (
                                  <Pause size={12} strokeWidth={1.8} />
                                )}
                                {c.status === 'suspendido' ? 'Activar' : 'Pausar'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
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
