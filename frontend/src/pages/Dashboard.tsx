import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Users, Database, Zap, TrendingUp, ArrowRight, Loader2 } from 'lucide-react'
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import api from '@/api/client'
import type { DashboardStats, ClienteStatus } from '@/types'

const SUITE_COLORS: Record<string, string> = {
  commerce:     '#34d399',
  ecommerce:    '#10b981',
  construccion: '#f59e0b',
  agrimensura:  '#14b8a6',
  prestamos:    '#8b5cf6',
  gerencia:     '#f59e0b',
  booking:      '#0ea5e9',
}

const SUITE_LABELS: Record<string, string> = {
  commerce:     'Commerce',
  ecommerce:    'eCommerce',
  construccion: 'Construcción',
  agrimensura:  'Agrimensura',
  prestamos:    'Préstamos',
  gerencia:     'Gerencia',
  booking:      'Booking',
}

const PLAN_COLOR: Record<string, string> = {
  starter:    '#636366',
  pro:        '#0a84ff',
  enterprise: '#8b5cf6',
}

const STATUS_BADGE: Record<ClienteStatus, string> = {
  activo:     'badge-green',
  trial:      'badge-amber',
  config:     'badge-blue',
  suspendido: 'badge-red',
}

export default function Dashboard() {
  const [stats, setStats]     = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)
  const navigate              = useNavigate()

  useEffect(() => {
    api.get('/dashboard')
      .then((r) => setStats(r.data))
      .catch(() => setError('No se pudo cargar el dashboard.'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 100 }}>
      <Loader2 size={20} style={{ animation: 'spin 1s linear infinite', color: 'var(--text-3)' }} />
    </div>
  )

  const total       = stats?.total_clientes ?? 0
  const activos     = stats?.clientes_activos ?? 0
  const trial       = stats?.clientes_trial ?? 0
  const totalSuites = (stats?.by_suite ?? []).length
  const apiEnabled  = stats?.clientes_api_enabled ?? stats?.recientes?.filter((c) => c.api_enabled).length ?? 0

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* Page title */}
      <div style={{ paddingBottom: 4 }}>
        <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-1)', margin: 0, letterSpacing: '-0.5px' }}>
          Dashboard
        </h1>
        <p style={{ fontSize: 12, color: 'var(--text-3)', margin: '3px 0 0' }}>
          Resumen del ecosistema ERP
        </p>
      </div>

      {error && (
        <div style={{ background: 'rgba(255,69,58,0.08)', border: '1px solid rgba(255,69,58,0.2)', borderRadius: 10, padding: '10px 14px', fontSize: 12, color: '#ff453a' }}>
          {error}
        </div>
      )}

      {/* KPI strip */}
      <div className="kpi-grid">
        <KpiCard
          accent="#34d399"
          icon={<Users size={15} strokeWidth={1.75} color="#34d399" />}
          label="Clientes activos"
          value={activos}
          sub={`${total} total registrados`}
        />
        <KpiCard
          accent="#ff9f0a"
          icon={<TrendingUp size={15} strokeWidth={1.75} color="#ff9f0a" />}
          label="En trial"
          value={trial}
          sub="pendientes de activar"
        />
        <KpiCard
          accent="#0a84ff"
          icon={<Database size={15} strokeWidth={1.75} color="#0a84ff" />}
          label="Suites activas"
          value={totalSuites}
          sub="de 7 disponibles"
        />
        <KpiCard
          accent="#8b5cf6"
          icon={<Zap size={15} strokeWidth={1.75} color="#8b5cf6" />}
          label="APIs habilitadas"
          value={apiEnabled}
          sub="con integración WA"
        />
      </div>

      {/* Main grid */}
      <div className="dashboard-grid">

        {/* Left col */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>

          {/* Chart */}
          <div className="card" style={{ flex: 1 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 16, letterSpacing: '-0.1px' }}>
              Clientes por suite
            </div>
            {(stats?.by_suite ?? []).length === 0 ? (
              <EmptyChart />
            ) : (
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={stats!.by_suite.map((s) => ({ ...s, name: SUITE_LABELS[s.suite] ?? s.suite }))} barSize={16} barCategoryGap="45%">
                  <XAxis dataKey="name" tick={{ fontSize: 9, fill: 'var(--text-3)' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12, color: 'var(--text-1)' }}
                    cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                    formatter={(v) => [v, 'clientes']}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {stats!.by_suite.map((e) => (
                      <Cell key={e.suite} fill={SUITE_COLORS[e.suite] ?? '#636366'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Plan breakdown */}
          <div className="card">
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 14, letterSpacing: '-0.1px' }}>
              Por plan
            </div>
            {(stats?.by_plan ?? []).length === 0 ? (
              <div style={{ fontSize: 12, color: 'var(--text-3)', textAlign: 'center', padding: '12px 0' }}>Sin datos</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {stats!.by_plan.map(({ plan, count }) => {
                  const pct = total > 0 ? Math.round((count / total) * 100) : 0
                  const color = PLAN_COLOR[plan] ?? '#636366'
                  return (
                    <div key={plan}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                        <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-2)', textTransform: 'capitalize' }}>{plan}</span>
                        <span style={{ fontSize: 11, color: 'var(--text-3)' }}>{count} · {pct}%</span>
                      </div>
                      <div style={{ height: 4, background: 'var(--surface-2)', borderRadius: 99 }}>
                        <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 99, transition: 'width 0.6s ease' }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

        </div>

        {/* Right col — recent clients */}
        <div className="card" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-2)', letterSpacing: '-0.1px' }}>Clientes recientes</div>
            <button
              className="btn-ghost"
              onClick={() => navigate('/clientes')}
              style={{ display: 'flex', alignItems: 'center', gap: 4 }}
            >
              Ver todos <ArrowRight size={11} strokeWidth={1.75} />
            </button>
          </div>

          {(stats?.recientes ?? []).length === 0 ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-3)', fontSize: 12, padding: 40 }}>
              Sin clientes registrados
            </div>
          ) : (
            <div className="table-scroll">
              <table style={{ width: '100%', minWidth: 460, borderCollapse: 'collapse', fontSize: 12 }}>
                <thead>
                  <tr>
                    <th className="table-header">Empresa</th>
                    <th className="table-header">Suite</th>
                    <th className="table-header">Plan</th>
                    <th className="table-header">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {(stats?.recientes ?? []).map((c) => (
                    <tr
                      key={c.id}
                      className="table-row"
                      onClick={() => navigate(`/clientes/${c.id}`)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td style={{ padding: '10px 20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                          <Avatar name={c.nombre} />
                          <div>
                            <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-1)' }}>{c.nombre}</div>
                            <div style={{ fontSize: 10, color: 'var(--text-3)', fontFamily: 'monospace', marginTop: 1 }}>{c.slug}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '10px 20px', color: 'var(--text-2)', fontSize: 11 }}>
                        {c.suite?.nombre ?? <span style={{ color: 'var(--text-3)' }}>—</span>}
                      </td>
                      <td style={{ padding: '10px 20px', color: 'var(--text-2)', textTransform: 'capitalize', fontSize: 11 }}>
                        {c.plan}
                      </td>
                      <td style={{ padding: '10px 20px' }}>
                        <span className={`badge ${STATUS_BADGE[c.status]}`} style={{ fontSize: 10 }}>{c.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>
    </div>
  )
}

function KpiCard({ accent, icon, label, value, sub }: {
  accent: string; icon: React.ReactNode; label: string; value: number; sub: string
}) {
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-3)', letterSpacing: 0.1 }}>{label}</span>
        <div style={{ width: 28, height: 28, borderRadius: 8, background: `${accent}15`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {icon}
        </div>
      </div>
      <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-1)', letterSpacing: '-1.2px', lineHeight: 1 }}>
        {value}
      </div>
      <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 7 }}>{sub}</div>
    </div>
  )
}

function Avatar({ name }: { name: string }) {
  return (
    <div style={{
      width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
      background: 'var(--surface-2)', border: '1px solid var(--border)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: 10, fontWeight: 600, color: 'var(--text-2)',
    }}>
      {name.slice(0, 2).toUpperCase()}
    </div>
  )
}

function EmptyChart() {
  return (
    <div style={{ height: 160, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-3)', fontSize: 12 }}>
      Sin clientes aún
    </div>
  )
}
