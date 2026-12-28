import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Users, Layers, Play, LifeBuoy, ArrowRight, Loader2, RefreshCw,
  Plus, ExternalLink, CheckCircle2, AlertTriangle, Clock, Sparkles,
} from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import api from '@/api/client'
import { getPortalUrl } from '@/utils/portal'
import { useUIStore } from '@/stores/uiStore'
import type { DashboardStats, ClienteStatus } from '@/types'

const SUITE_COLORS: Record<string, string> = {
  commerce:     '#10b981',
  construccion: '#f59e0b',
  agrimensura:  '#14b8a6',
  prestamos:    '#8b5cf6',
  gerencia:     '#eab308',
  booking:      '#0ea5e9',
}

const SUITE_LABELS: Record<string, string> = {
  commerce:     'Commerce',
  construccion: 'Construcción',
  agrimensura:  'Agrimensura',
  prestamos:    'Préstamos',
  gerencia:     'Gerencia',
  booking:      'Booking',
}

const PLAN_COLOR: Record<string, string> = {
  starter:    '#64748b',
  pro:        '#3b82f6',
  enterprise: '#8b5cf6',
}

const STATUS_BADGE: Record<ClienteStatus, string> = {
  activo:     'badge-green',
  trial:      'badge-amber',
  config:     'badge-blue',
  suspendido: 'badge-red',
}

const PRIORITY_STYLE: Record<string, { label: string; color: string; bg: string }> = {
  urgent: { label: 'Urgente', color: '#ef4444', bg: 'rgba(239,68,68,0.14)' },
  high:   { label: 'Alta',    color: '#f59e0b', bg: 'rgba(245,158,11,0.14)' },
  medium: { label: 'Media',   color: '#3b82f6', bg: 'rgba(59,130,246,0.14)' },
  low:    { label: 'Baja',    color: '#64748b', bg: 'rgba(100,116,139,0.14)' },
}

const AVATAR_COLORS = [
  '#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#06b6d4', '#ec4899', '#14b8a6',
]
function avatarColor(name: string) {
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) & 0xffff
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
}

export default function Dashboard() {
  const [stats, setStats]           = useState<DashboardStats | null>(null)
  const [loading, setLoading]       = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError]           = useState<string | null>(null)
  const navigate                    = useNavigate()
  const openClienteModal            = useUIStore((s) => s.openClienteModal)

  const loadStats = useCallback((isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    setError(null)
    api.get('/dashboard')
      .then((r) => setStats(r.data))
      .catch(() => setError('No se pudo cargar el dashboard.'))
      .finally(() => {
        setLoading(false)
        setRefreshing(false)
      })
  }, [])

  useEffect(() => {
    loadStats(false)
  }, [loadStats])

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 110 }}>
        <Loader2 size={22} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent)' }} />
      </div>
    )
  }

  const total        = stats?.total_clientes ?? 0
  const activos      = stats?.clientes_activos ?? 0
  const trial        = stats?.clientes_trial ?? 0
  const config       = stats?.clientes_config ?? 0
  const suspendidos  = stats?.clientes_suspendidos ?? 0
  const demosActivas = stats?.demos_activas ?? 0
  const totalSuites  = stats?.total_suites ?? (stats?.suites_overview?.length || 6)
  const totalModulos = stats?.total_modulos ?? 0
  const totalAddons  = stats?.total_addons ?? 0
  const support      = stats?.support ?? { total: 0, open: 0, in_progress: 0, resolved: 0, urgent_open: 0, recent: [] }
  const openTickets  = support.open + support.in_progress

  const suitesOverview = stats?.suites_overview ?? []
  const chartData = (stats?.by_suite ?? []).map((s) => ({
    ...s,
    name: SUITE_LABELS[s.suite] ?? s.nombre ?? s.suite,
    fill: SUITE_COLORS[s.suite] ?? s.color ?? '#22c55e',
  }))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* Header bar */}
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 600, color: 'var(--accent)', marginBottom: 4, letterSpacing: '0.02em' }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)' }} />
            ECOSISTEMA SMK ERP
          </div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-1)', margin: 0, letterSpacing: '-0.5px' }}>
            Panel ejecutivo
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-3)', margin: '3px 0 0' }}>
            Control de empresas, suites modulares, entornos demo y soporte
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            className="btn-secondary"
            onClick={() => loadStats(true)}
            disabled={refreshing}
            title="Actualizar métricas"
            style={{ padding: '7px 11px' }}
          >
            <RefreshCw size={14} style={{ animation: refreshing ? 'spin 0.8s linear infinite' : 'none' }} />
            Actualizar
          </button>
          <button className="btn-secondary" onClick={() => navigate('/suites')}>
            <Layers size={14} />
            Centro de suites
          </button>
          <button className="btn-primary" onClick={openClienteModal}>
            <Plus size={14} strokeWidth={2.2} />
            Nueva empresa
          </button>
        </div>
      </div>

      {error && (
        <div style={{
          background: 'rgba(239,68,68,0.1)',
          border: '1px solid rgba(239,68,68,0.25)',
          borderRadius: 12,
          padding: '10px 14px',
          fontSize: 13,
          color: '#ef4444',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}>
          <AlertTriangle size={15} />
          {error}
        </div>
      )}

      {/* KPI strip */}
      <div className="kpi-grid">
        <KpiCard
          accent="#22c55e"
          icon={<Users size={16} strokeWidth={1.9} color="#22c55e" />}
          label="Clientes activos"
          value={activos}
          sub={`${total} registrados · ${trial + config} en onboarding`}
          onClick={() => navigate('/clientes')}
        />
        <KpiCard
          accent="#3b82f6"
          icon={<Layers size={16} strokeWidth={1.9} color="#3b82f6" />}
          label="Suites del catálogo"
          value={totalSuites}
          sub={`${totalModulos} módulos · ${totalAddons} add-ons web`}
          onClick={() => navigate('/suites')}
        />
        <KpiCard
          accent="#8b5cf6"
          icon={<Play size={16} strokeWidth={1.9} color="#8b5cf6" />}
          label="Demos activas"
          value={demosActivas}
          sub={`de ${totalSuites} suites listas para probar`}
          onClick={() => navigate('/suites')}
        />
        <KpiCard
          accent={support.urgent_open > 0 ? '#ef4444' : openTickets > 0 ? '#f59e0b' : '#10b981'}
          icon={
            <LifeBuoy
              size={16}
              strokeWidth={1.9}
              color={support.urgent_open > 0 ? '#ef4444' : openTickets > 0 ? '#f59e0b' : '#10b981'}
            />
          }
          label="Soporte pendiente"
          value={openTickets}
          sub={
            openTickets === 0
              ? `${support.resolved} resueltos · todo al día`
              : `${support.urgent_open} prioritarios · ${support.resolved} resueltos`
          }
          onClick={() => navigate('/tickets')}
        />
      </div>

      {/* Suites overview grid */}
      {suitesOverview.length > 0 && (
        <div className="card" style={{ padding: '18px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, gap: 12 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-1)', letterSpacing: '-0.2px' }}>
                Suites y entornos demo
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 2 }}>
                Estado comercial por vertical y acceso directo a demos
              </div>
            </div>
            <button className="btn-ghost" onClick={() => navigate('/suites')}>
              Administrar módulos <ArrowRight size={12} />
            </button>
          </div>

          <div className="suites-mini-grid">
            {suitesOverview.map((s) => {
              const accent = SUITE_COLORS[s.slug] ?? s.color ?? '#22c55e'
              const isGerencia = s.slug === 'gerencia'
              return (
                <div
                  key={s.id}
                  style={{
                    background: 'var(--surface-2)',
                    border: `1px solid ${isGerencia ? `${accent}55` : 'var(--border)'}`,
                    borderRadius: 12,
                    padding: '13px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    transition: 'border-color 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <span style={{ width: 9, height: 9, borderRadius: '50%', background: accent, flexShrink: 0, boxShadow: `0 0 0 3px ${accent}22` }} />
                      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {s.nombre}
                      </span>
                    </div>
                    {isGerencia && (
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', gap: 3,
                        fontSize: 10, fontWeight: 600, padding: '2px 7px', borderRadius: 999,
                        background: `${accent}20`, color: accent, flexShrink: 0,
                      }}>
                        <Sparkles size={10} /> Entrada
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--text-3)' }}>
                    <span>
                      <strong style={{ color: 'var(--text-1)', fontWeight: 600 }}>{s.clientes_count}</strong> {s.clientes_count === 1 ? 'cliente' : 'clientes'}
                    </span>
                    <span>{s.modules_count} módulos</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                    {s.has_demo && s.demo_slug ? (
                      <>
                        <span className="badge badge-green" style={{ fontSize: 10, padding: '2px 8px' }}>
                          Demo activa
                        </span>
                        <a
                          href={getPortalUrl(s.demo_slug, s.slug)}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-ghost"
                          style={{ padding: '4px 8px', fontSize: 11 }}
                        >
                          Abrir <ExternalLink size={11} />
                        </a>
                      </>
                    ) : (
                      <>
                        <span style={{ fontSize: 11, color: 'var(--text-3)' }}>Sin demo</span>
                        <button
                          className="btn-ghost"
                          onClick={() => navigate('/suites')}
                          style={{ padding: '4px 8px', fontSize: 11 }}
                        >
                          Lanzar <ArrowRight size={11} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Main executive grid */}
      <div className="dashboard-grid">

        {/* Left col: Charts + Health */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>

          {/* Clientes por suite chart */}
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)', letterSpacing: '-0.1px' }}>
                Clientes por suite
              </div>
              <span style={{ fontSize: 11, color: 'var(--text-3)' }}>{total} total</span>
            </div>
            {chartData.every((c) => c.count === 0) ? (
              <EmptyChart />
            ) : (
              <ResponsiveContainer width="100%" height={175}>
                <BarChart data={chartData} barSize={22} margin={{ top: 4, right: 6, left: -24, bottom: 0 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--text-3)' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--text-3)' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--surface)',
                      border: '1px solid var(--border-2)',
                      borderRadius: 10,
                      fontSize: 12,
                      color: 'var(--text-1)',
                      boxShadow: 'var(--shadow-md)',
                    }}
                    cursor={{ fill: 'rgba(148,163,184,0.08)' }}
                    formatter={(v) => [v, 'Clientes']}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {chartData.map((e) => (
                      <Cell key={e.suite} fill={e.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Estado de cartera + Planes */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)', marginBottom: 10 }}>
                Estado de la cartera
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                <MiniStat label="Activos" value={activos} color="#22c55e" />
                <MiniStat label="Config" value={config} color="#3b82f6" />
                <MiniStat label="Trial" value={trial} color="#f59e0b" />
                <MiniStat label="Pausados" value={suspendidos} color="#ef4444" />
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)', marginBottom: 12 }}>
                Distribución por plan
              </div>
              {(stats?.by_plan ?? []).length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--text-3)', textAlign: 'center', padding: '8px 0' }}>
                  Sin planes asignados
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {stats!.by_plan.map(({ plan, count }) => {
                    const pct = total > 0 ? Math.round((count / total) * 100) : 0
                    const color = PLAN_COLOR[plan] ?? '#64748b'
                    return (
                      <div key={plan}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                          <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-2)', textTransform: 'capitalize' }}>
                            {plan}
                          </span>
                          <span style={{ fontSize: 11.5, color: 'var(--text-3)', fontWeight: 500 }}>
                            {count} · {pct}%
                          </span>
                        </div>
                        <div style={{ height: 6, background: 'var(--surface-2)', borderRadius: 99, overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 99, transition: 'width 0.5s ease' }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

        </div>

        {/* Right col: Recent Clients + Support Queue */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>

          {/* Recent clients table */}
          <div className="card" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-1)', letterSpacing: '-0.1px' }}>
                  Empresas recientes
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-3)', marginTop: 1 }}>
                  Últimos entornos provisionados
                </div>
              </div>
              <button className="btn-ghost" onClick={() => navigate('/clientes')}>
                Ver todas <ArrowRight size={12} />
              </button>
            </div>

            {(stats?.recientes ?? []).length === 0 ? (
              <div style={{ padding: '44px 20px', textAlign: 'center', color: 'var(--text-3)', fontSize: 13 }}>
                No hay empresas registradas aún.
              </div>
            ) : (
              <div className="table-scroll">
                <table style={{ width: '100%', minWidth: 500, borderCollapse: 'collapse', fontSize: 12.5 }}>
                  <thead>
                    <tr>
                      <th className="table-header">Empresa</th>
                      <th className="table-header">Suite</th>
                      <th className="table-header">Estado</th>
                      <th className="table-header" style={{ textAlign: 'right' }}>Portal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(stats?.recientes ?? []).map((c) => {
                      const portal = getPortalUrl(c.slug, c.suite?.slug, c.suites)
                      return (
                        <tr
                          key={c.id}
                          className="table-row"
                          onClick={() => navigate(`/clientes/${c.id}`)}
                          style={{ cursor: 'pointer' }}
                        >
                          <td style={{ padding: '11px 18px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <Avatar name={c.nombre} />
                              <div style={{ minWidth: 0 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)' }}>
                                    {c.nombre}
                                  </span>
                                  {c.is_demo && (
                                    <span className="badge badge-violet" style={{ fontSize: 9.5, padding: '1px 6px' }}>
                                      DEMO
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'monospace', marginTop: 1 }}>
                                  {c.slug} · {c.plan}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td style={{ padding: '11px 18px', color: 'var(--text-2)', fontSize: 12 }}>
                            {c.suite ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                <span style={{
                                  width: 7, height: 7, borderRadius: '50%',
                                  background: SUITE_COLORS[c.suite.slug] ?? c.suite.color ?? '#22c55e',
                                }} />
                                {c.suite.nombre}
                              </span>
                            ) : (
                              <span style={{ color: 'var(--text-3)' }}>—</span>
                            )}
                          </td>
                          <td style={{ padding: '11px 18px' }}>
                            <span className={`badge ${STATUS_BADGE[c.status]}`} style={{ fontSize: 10.5 }}>
                              {c.status}
                            </span>
                          </td>
                          <td style={{ padding: '11px 18px', textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                            <a
                              href={portal}
                              target="_blank"
                              rel="noreferrer"
                              className="btn-ghost"
                              title={`Abrir ${portal}`}
                              style={{ padding: '4px 9px', fontSize: 11.5 }}
                            >
                              Abrir <ExternalLink size={11} />
                            </a>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Support queue card */}
          <div className="card" style={{ padding: '16px 20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-1)' }}>
                  Cola de soporte
                </div>
                {openTickets > 0 && (
                  <span className="badge badge-amber" style={{ fontSize: 10.5, padding: '2px 8px' }}>
                    {openTickets} pendientes
                  </span>
                )}
              </div>
              <button className="btn-ghost" onClick={() => navigate('/tickets')}>
                Ir a Soporte <ArrowRight size={12} />
              </button>
            </div>

            {support.recent.length === 0 ? (
              <div style={{
                background: 'var(--surface-2)',
                border: '1px solid var(--border)',
                borderRadius: 12,
                padding: '18px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
              }}>
                <div style={{
                  width: 34, height: 34, borderRadius: 10,
                  background: 'rgba(34,197,94,0.14)', color: '#22c55e',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}>
                  <CheckCircle2 size={18} />
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)' }}>
                    Sin casos abiertos
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 1 }}>
                    Todos los reportes de soporte están atendidos ({support.resolved} resueltos).
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {support.recent.map((t) => {
                  const p = PRIORITY_STYLE[t.priority] ?? PRIORITY_STYLE.medium
                  return (
                    <div
                      key={t.id}
                      onClick={() => navigate('/tickets')}
                      style={{
                        background: 'var(--surface-2)',
                        border: '1px solid var(--border)',
                        borderRadius: 11,
                        padding: '10px 13px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-1)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {t.subject}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span>{t.cliente_nombre ?? t.suite_slug ?? 'General'}</span>
                          <span>·</span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                            <Clock size={10} /> {t.status === 'in_progress' ? 'En progreso' : 'Abierto'}
                          </span>
                        </div>
                      </div>
                      <span style={{
                        fontSize: 10.5, fontWeight: 600, padding: '2px 8px', borderRadius: 999,
                        background: p.bg, color: p.color, flexShrink: 0,
                      }}>
                        {p.label}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

        </div>

      </div>
    </div>
  )
}

function KpiCard({ accent, icon, label, value, sub, onClick }: {
  accent: string
  icon: React.ReactNode
  label: string
  value: number
  sub: string
  onClick?: () => void
}) {
  return (
    <div
      className="card"
      onClick={onClick}
      style={{
        display: 'flex',
        flexDirection: 'column',
        cursor: onClick ? 'pointer' : 'default',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: 2,
        background: `linear-gradient(90deg, ${accent}, transparent)`,
        opacity: 0.75,
      }} />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-3)' }}>{label}</span>
        <div style={{
          width: 32, height: 32, borderRadius: 10,
          background: `${accent}18`,
          border: `1px solid ${accent}30`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {icon}
        </div>
      </div>
      <div style={{ fontSize: 30, fontWeight: 700, color: 'var(--text-1)', letterSpacing: '-1.2px', lineHeight: 1 }}>
        {value}
      </div>
      <div style={{ fontSize: 11.5, color: 'var(--text-3)', marginTop: 8 }}>{sub}</div>
    </div>
  )
}

function MiniStat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{
      background: 'var(--surface-2)',
      border: '1px solid var(--border)',
      borderRadius: 10,
      padding: '9px 10px',
      textAlign: 'center',
    }}>
      <div style={{ fontSize: 18, fontWeight: 700, color, lineHeight: 1.1 }}>{value}</div>
      <div style={{ fontSize: 10.5, color: 'var(--text-3)', marginTop: 3 }}>{label}</div>
    </div>
  )
}

function Avatar({ name }: { name: string }) {
  const bg = avatarColor(name)
  return (
    <div style={{
      width: 32, height: 32, borderRadius: 10, flexShrink: 0,
      background: `${bg}22`, border: `1px solid ${bg}44`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: 11, fontWeight: 700, color: bg,
    }}>
      {name.slice(0, 2).toUpperCase()}
    </div>
  )
}

function EmptyChart() {
  return (
    <div style={{ height: 175, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-3)', fontSize: 12.5 }}>
      Sin clientes reales asignados aún
    </div>
  )
}
