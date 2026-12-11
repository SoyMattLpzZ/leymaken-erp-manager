import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Loader2, Database, Key, ExternalLink, Plus, Copy,
  Trash2, RefreshCw, CheckCircle, X,
} from 'lucide-react'
import api from '@/api/client'
import type { Suite, Cliente, ClienteStatus } from '@/types'

const SUITE_META: Record<string, { badge: string; accent: string }> = {
  commerce:     { badge: 'badge-green',  accent: '#34d399' },
  ecomerce:     { badge: 'badge-green',  accent: '#34d399' },
  ecommerce:    { badge: 'badge-green',  accent: '#34d399' },
  construccion: { badge: 'badge-amber',  accent: '#f59e0b' },
  agrimensura:  { badge: 'badge-teal',   accent: '#14b8a6' },
  prestamos:    { badge: 'badge-violet', accent: '#8b5cf6' },
  gerencia:     { badge: 'badge-amber',  accent: '#f59e0b' },
  booking:      { badge: 'badge-sky',    accent: '#0ea5e9' },
}

interface ApiKey {
  id: number
  key_prefix: string
  created_at: string
  last_used_at: string | null
}

interface KeysModalState {
  cliente: Cliente
  keys: ApiKey[]
  loading: boolean
  newKey: string | null
  generating: boolean
  error: string | null
}

export default function Suites() {
  const [suites, setSuites]       = useState<Suite[]>([])
  const [clientes, setClientes]   = useState<Cliente[]>([])
  const [filterSuite, setFilter]  = useState<string>('all')
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState<string | null>(null)
  const [copied, setCopied]       = useState<string | null>(null)
  const [keysModal, setKeysModal] = useState<KeysModalState | null>(null)
  const navigate                  = useNavigate()

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    Promise.all([api.get('/suites'), api.get('/clientes')])
      .then(([s, c]) => { setSuites(s.data); setClientes(c.data) })
      .catch(() => setError('No se pudieron cargar las suites y clientes.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (!keysModal) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setKeysModal(null) }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [keysModal])

  const openKeysModal = async (cliente: Cliente) => {
    setKeysModal({ cliente, keys: [], loading: true, newKey: null, generating: false, error: null })
    try {
      const res = await api.get(`/clientes/${cliente.id}/api-keys`)
      setKeysModal(m => m ? { ...m, keys: res.data, loading: false } : null)
    } catch {
      setKeysModal(m => m ? { ...m, keys: [], loading: false, error: 'Error al cargar las API keys.' } : null)
    }
  }

  const generateKey = async () => {
    if (!keysModal) return
    setKeysModal(m => m ? { ...m, generating: true, error: null } : null)
    try {
      const res = await api.post(`/clientes/${keysModal.cliente.id}/api-keys`, {
        name: 'Default',
        scopes: ['catalog', 'orders', 'clients'],
      })
      const keysRes = await api.get(`/clientes/${keysModal.cliente.id}/api-keys`)
      setKeysModal(m => m ? {
        ...m,
        keys: keysRes.data,
        newKey: res.data.plain_key ?? res.data.key ?? null,
        generating: false,
      } : null)
    } catch {
      setKeysModal(m => m ? { ...m, generating: false, error: 'No se pudo generar la API key.' } : null)
    }
  }

  const revokeKey = async (keyId: number) => {
    if (!keysModal) return
    try {
      await api.delete(`/clientes/${keysModal.cliente.id}/api-keys/${keyId}`)
      setKeysModal(m => m ? { ...m, keys: m.keys.filter(k => k.id !== keyId), newKey: null, error: null } : null)
    } catch {
      setKeysModal(m => m ? { ...m, error: 'No se pudo revocar la API key.' } : null)
    }
  }

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text)
    setCopied(text)
    setTimeout(() => setCopied(null), 2000)
  }

  const filtered = filterSuite === 'all'
    ? clientes.filter(c => c.suite)
    : clientes.filter(c => c.suite?.slug === filterSuite)

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 80 }}>
      <Loader2 size={22} style={{ animation: 'spin 1s linear infinite', color: 'var(--text-3)' }} />
    </div>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: 21, fontWeight: 700, color: 'var(--text-1)', margin: 0, letterSpacing: '-0.5px' }}>
            Centro
          </h1>
          <p style={{ fontSize: 12, color: 'var(--text-3)', margin: '4px 0 0' }}>
            {suites.length} suites · {clientes.filter(c => c.suite).length} asignaciones activas
          </p>
        </div>
        <button className="btn-secondary" onClick={load} style={{ gap: 6, padding: '7px 13px', fontSize: 12 }}>
          <RefreshCw size={12} strokeWidth={2} />
          Actualizar
        </button>
      </div>

      {/* Suite filter chips */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <FilterChip active={filterSuite === 'all'} accent="#636366" onClick={() => setFilter('all')}>
          Todas
        </FilterChip>
        {suites.map(s => {
          const meta = SUITE_META[s.slug] ?? { accent: '#636366' }
          return (
            <FilterChip key={s.id} active={filterSuite === s.slug} accent={meta.accent} onClick={() => setFilter(filterSuite === s.slug ? 'all' : s.slug)}>
              {s.nombre} · {s.clientes_count}
            </FilterChip>
          )
        })}
      </div>

      {error && (
        <div style={{ background: 'rgba(255,69,58,0.08)', border: '1px solid rgba(255,69,58,0.2)', borderRadius: 10, padding: '10px 14px', fontSize: 12, color: '#ff453a', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span>{error}</span>
          <button className="btn-ghost" onClick={load}>Reintentar</button>
        </div>
      )}

      {/* ── Sección: Suites activas ─────────────────────────────────── */}
      <section>
        <SectionHeader icon={<Key size={14} strokeWidth={1.75} />} title="Suites activas" count={filtered.length} />
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          {filtered.length === 0 ? (
            <div style={{ padding: '32px 20px', textAlign: 'center', color: 'var(--text-3)', fontSize: 12 }}>
              Sin asignaciones{filterSuite !== 'all' ? ' para esta suite' : ''}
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
                    <th className="table-header">Estado</th>
                    <th className="table-header">URL acceso</th>
                    <th className="table-header" style={{ textAlign: 'right' }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(c => {
                    const meta = SUITE_META[c.suite?.slug ?? ''] ?? { badge: 'badge-gray', accent: '#636366' }
                    return (
                      <tr key={c.id} className="table-row" onClick={() => navigate(`/clientes/${c.id}`)} style={{ cursor: 'pointer' }}>
                        <td style={{ padding: '11px 20px' }}>
                          <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-1)' }}>{c.nombre}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 1 }}>{c.email ?? '—'}</div>
                        </td>
                        <td style={{ padding: '11px 20px' }}>
                          {c.suite && <span className={`badge ${meta.badge}`}>{c.suite.nombre}</span>}
                        </td>
                        <td style={{ padding: '11px 20px', fontFamily: 'monospace', fontSize: 12, color: 'var(--text-2)' }}>
                          {c.slug}
                        </td>
                        <td style={{ padding: '11px 20px', fontSize: 12, color: 'var(--text-2)' }}>{c.plan}</td>
                        <td style={{ padding: '11px 20px' }}><StatusBadge status={c.status} /></td>
                        <td style={{ padding: '11px 20px' }}>
                          <a
                            href={`https://${c.slug}.leymaken.com`} target="_blank" rel="noreferrer"
                            onClick={e => e.stopPropagation()}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--accent)', textDecoration: 'none', fontFamily: 'monospace' }}
                          >
                            {c.slug}.leymaken.com <ExternalLink size={10} strokeWidth={2} />
                          </a>
                        </td>
                        <td style={{ padding: '11px 20px', textAlign: 'right' }}>
                          <button className="btn-ghost" onClick={e => { e.stopPropagation(); navigate(`/clientes/${c.id}`) }}>Ver</button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* ── Sección: Bases de datos ─────────────────────────────────── */}
      <section>
        <SectionHeader icon={<Database size={14} strokeWidth={1.75} />} title="Bases de datos" count={filtered.length} />
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          {filtered.length === 0 ? (
            <div style={{ padding: '32px 20px', textAlign: 'center', color: 'var(--text-3)', fontSize: 12 }}>
              Sin bases de datos activas
            </div>
          ) : (
            <div className="table-scroll">
              <table style={{ width: '100%', minWidth: 680, borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr>
                    <th className="table-header">Empresa</th>
                    <th className="table-header">Suite</th>
                    <th className="table-header">Base de datos</th>
                    <th className="table-header">Host</th>
                    <th className="table-header">Puerto</th>
                    <th className="table-header">Estado</th>
                    <th className="table-header" style={{ textAlign: 'right' }}>Connection string</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(c => {
                    const dbName   = c.db_name ?? `erp_${c.slug}`
                    const connStr  = `mysql://erp_manager@leymaken_mysql:3307/${dbName}`
                    const meta     = SUITE_META[c.suite?.slug ?? ''] ?? { badge: 'badge-gray', accent: '#636366' }
                    const isCopied = copied === connStr
                    return (
                      <tr key={c.id} className="table-row">
                        <td style={{ padding: '11px 20px' }}>
                          <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-1)' }}>{c.nombre}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'monospace', marginTop: 1 }}>{c.slug}</div>
                        </td>
                        <td style={{ padding: '11px 20px' }}>
                          {c.suite && <span className={`badge ${meta.badge}`}>{c.suite.nombre}</span>}
                        </td>
                        <td style={{ padding: '11px 20px', fontFamily: 'monospace', fontSize: 12, color: 'var(--text-1)' }}>{dbName}</td>
                        <td style={{ padding: '11px 20px', fontFamily: 'monospace', fontSize: 12, color: 'var(--text-2)' }}>leymaken_mysql</td>
                        <td style={{ padding: '11px 20px', fontFamily: 'monospace', fontSize: 12, color: 'var(--text-2)' }}>3307</td>
                        <td style={{ padding: '11px 20px' }}><StatusBadge status={c.status} /></td>
                        <td style={{ padding: '11px 20px', textAlign: 'right' }}>
                          <button className="btn-ghost" onClick={() => copyText(connStr)} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            {isCopied
                              ? <><CheckCircle size={11} strokeWidth={2} style={{ color: '#34d399' }} /> Copiado</>
                              : <><Copy size={11} strokeWidth={2} /> Copiar</>}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* ── Sección: API Keys ───────────────────────────────────────── */}
      <section>
        <SectionHeader icon={<Key size={14} strokeWidth={1.75} />} title="API Keys" count={filtered.length} />
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          {filtered.length === 0 ? (
            <div style={{ padding: '32px 20px', textAlign: 'center', color: 'var(--text-3)', fontSize: 12 }}>
              Sin empresas con suite asignada
            </div>
          ) : (
            <div className="table-scroll">
              <table style={{ width: '100%', minWidth: 560, borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr>
                    <th className="table-header">Empresa</th>
                    <th className="table-header">Suite</th>
                    <th className="table-header">Subdominio</th>
                    <th className="table-header">Estado</th>
                    <th className="table-header" style={{ textAlign: 'right' }}>API Keys</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(c => {
                    const meta = SUITE_META[c.suite?.slug ?? ''] ?? { badge: 'badge-gray', accent: '#636366' }
                    return (
                      <tr key={c.id} className="table-row">
                        <td style={{ padding: '11px 20px' }}>
                          <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-1)' }}>{c.nombre}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 1 }}>{c.email ?? '—'}</div>
                        </td>
                        <td style={{ padding: '11px 20px' }}>
                          {c.suite && <span className={`badge ${meta.badge}`}>{c.suite.nombre}</span>}
                        </td>
                        <td style={{ padding: '11px 20px', fontFamily: 'monospace', fontSize: 12, color: 'var(--text-2)' }}>{c.slug}</td>
                        <td style={{ padding: '11px 20px' }}><StatusBadge status={c.status} /></td>
                        <td style={{ padding: '11px 20px', textAlign: 'right' }}>
                          <button
                            className="btn-primary"
                            onClick={() => openKeysModal(c)}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 12px', fontSize: 11 }}
                          >
                            <Key size={11} strokeWidth={2} />
                            Gestionar keys
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* ── Modal: API Keys ─────────────────────────────────────────── */}
      {keysModal && (
        <div
          onClick={() => setKeysModal(null)}
          style={{
            position: 'fixed', inset: 0, zIndex: 300,
            background: 'rgba(0,0,0,0.6)',
            backdropFilter: 'blur(4px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: 20,
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`API Keys de ${keysModal.cliente.nombre}`}
            onClick={e => e.stopPropagation()}
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: 14,
              width: '100%',
              maxWidth: 520,
              boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
            }}
          >
            {/* Modal header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-1)', letterSpacing: '-0.3px' }}>
                  API Keys — {keysModal.cliente.nombre}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 2, fontFamily: 'monospace' }}>
                  {keysModal.cliente.slug}
                </div>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setKeysModal(null)}
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 8, width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-2)' }}
              >
                <X size={13} strokeWidth={2} />
              </button>
            </div>

            {keysModal.error && (
              <div style={{ margin: '14px 20px 0', padding: '9px 14px', background: 'rgba(255,69,58,0.08)', border: '1px solid rgba(255,69,58,0.2)', borderRadius: 9, fontSize: 12, color: '#ff453a' }}>
                {keysModal.error}
              </div>
            )}

            {/* New key banner */}
            {keysModal.newKey && (
              <div style={{ margin: '14px 20px 0', padding: '12px 14px', background: '#059669' + '15', border: '1px solid #059669' + '35', borderRadius: 10 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#34d399', marginBottom: 6 }}>
                  Key generada — copia ahora, no se mostrara de nuevo
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <code style={{ flex: 1, fontSize: 11, fontFamily: 'monospace', color: 'var(--text-1)', wordBreak: 'break-all' }}>
                    {keysModal.newKey}
                  </code>
                  <button
                    onClick={() => copyText(keysModal.newKey!)}
                    className="btn-ghost"
                    style={{ flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11 }}
                  >
                    {copied === keysModal.newKey ? <CheckCircle size={11} style={{ color: '#34d399' }} /> : <Copy size={11} />}
                    {copied === keysModal.newKey ? 'Copiado' : 'Copiar'}
                  </button>
                </div>
              </div>
            )}

            {/* Keys list */}
            <div style={{ padding: '14px 20px', minHeight: 80 }}>
              {keysModal.loading ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '20px 0' }}>
                  <Loader2 size={18} style={{ animation: 'spin 1s linear infinite', color: 'var(--text-3)' }} />
                </div>
              ) : keysModal.keys.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-3)', fontSize: 12 }}>
                  Sin API Keys — genera la primera abajo
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {keysModal.keys.map(k => (
                    <div key={k.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', background: 'var(--surface-2)', borderRadius: 8, border: '1px solid var(--border)' }}>
                      <Key size={12} strokeWidth={1.75} style={{ color: 'var(--text-3)', flexShrink: 0 }} />
                      <code style={{ flex: 1, fontSize: 12, fontFamily: 'monospace', color: 'var(--text-1)' }}>
                        {k.key_prefix}••••••••••••••••
                      </code>
                      <div style={{ fontSize: 10, color: 'var(--text-3)', flexShrink: 0 }}>
                        {k.last_used_at
                          ? `Usado ${new Date(k.last_used_at).toLocaleDateString('es-DO')}`
                          : `Creado ${new Date(k.created_at).toLocaleDateString('es-DO')}`}
                      </div>
                      <button
                        type="button"
                        aria-label="Revocar API key"
                        onClick={() => revokeKey(k.id)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', display: 'flex', padding: 3, borderRadius: 5, flexShrink: 0 }}
                        title="Revocar"
                      >
                        <Trash2 size={12} strokeWidth={1.75} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 11, color: 'var(--text-3)' }}>
                {keysModal.keys.length} key{keysModal.keys.length !== 1 ? 's' : ''} activa{keysModal.keys.length !== 1 ? 's' : ''}
              </span>
              <button
                className="btn-primary"
                onClick={generateKey}
                disabled={keysModal.generating}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                {keysModal.generating
                  ? <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />
                  : <Plus size={13} strokeWidth={2.5} />}
                Generar nueva key
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}

function SectionHeader({ icon, title, count }: { icon: React.ReactNode; title: string; count: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 10 }}>
      <span style={{ color: 'var(--text-3)', display: 'flex' }}>{icon}</span>
      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)', letterSpacing: '-0.2px' }}>{title}</span>
      <span style={{ fontSize: 11, color: 'var(--text-3)' }}>{count}</span>
    </div>
  )
}

function FilterChip({ active, accent, onClick, children }: {
  active: boolean; accent: string; onClick: () => void; children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '5px 14px', borderRadius: 20,
        border: `1px solid ${active ? accent + '60' : 'var(--border)'}`,
        background: active ? accent + '15' : 'transparent',
        color: active ? accent : 'var(--text-3)',
        fontSize: 12, fontWeight: active ? 600 : 400, cursor: 'pointer',
      }}
    >
      {children}
    </button>
  )
}

function StatusBadge({ status }: { status: ClienteStatus }) {
  const map: Record<ClienteStatus, string> = {
    activo: 'badge-green', trial: 'badge-amber', config: 'badge-blue', suspendido: 'badge-red',
  }
  return <span className={`badge ${map[status]}`}>{status}</span>
}
