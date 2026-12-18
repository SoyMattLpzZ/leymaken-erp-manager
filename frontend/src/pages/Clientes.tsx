import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Loader2 } from 'lucide-react'
import api from '@/api/client'
import type { Cliente, ClienteStatus } from '@/types'
import { useUIStore } from '@/stores/uiStore'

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
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [search, setSearch]     = useState('')
  const [loading, setLoading]   = useState(true)
  const navigate                = useNavigate()
  const clienteModal            = useUIStore((s) => s.clienteModal)

  const load = () =>
    api.get('/clientes').then((r) => setClientes(r.data)).finally(() => setLoading(false))

  useEffect(() => { load() }, [])

  // Refresh list when modal closes after a creation
  const prevModal = { current: clienteModal }
  useEffect(() => {
    if (prevModal.current && !clienteModal) load()
    prevModal.current = clienteModal
  }, [clienteModal])

  const filtered = clientes.filter((c) =>
    c.nombre.toLowerCase().includes(search.toLowerCase()) ||
    c.slug.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-1)', margin: 0, letterSpacing: '-0.5px' }}>
            Clientes
          </h1>
          <p style={{ fontSize: 12, color: 'var(--text-3)', margin: '3px 0 0' }}>
            {clientes.length} empresas registradas
          </p>
        </div>
      </div>

      {/* Search */}
      <div style={{ position: 'relative', maxWidth: 300 }}>
        <Search size={13} strokeWidth={1.75} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} />
        <input
          className="input"
          style={{ paddingLeft: 32 }}
          placeholder="Buscar empresa..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Table */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 60 }}>
          <Loader2 size={20} style={{ animation: 'spin 1s linear infinite', color: 'var(--text-3)' }} />
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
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
                        <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-1)', letterSpacing: '-0.1px' }}>{c.nombre}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{c.email ?? '—'}</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '11px 20px' }}>
                    {c.suite
                      ? <span className={`badge ${SUITE_BADGE[c.suite.slug] ?? 'badge-gray'}`}>{c.suite.nombre}</span>
                      : <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>—</span>
                    }
                  </td>
                  <td style={{ padding: '11px 20px', color: 'var(--text-2)', fontFamily: 'monospace', fontSize: 12 }}>
                    {c.slug}.leymaken.com
                  </td>
                  <td style={{ padding: '11px 20px', color: 'var(--text-2)', fontSize: 12, textTransform: 'capitalize' }}>
                    {c.plan}
                  </td>
                  <td style={{ padding: '11px 20px' }}>
                    {c.db_name
                      ? <span style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--text-2)' }}>{c.db_name}</span>
                      : <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>sin DB</span>
                    }
                  </td>
                  <td style={{ padding: '11px 20px' }}>
                    <StatusBadge status={c.status} />
                  </td>
                  <td style={{ padding: '11px 20px', textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                    <button className="btn-ghost" onClick={() => navigate(`/clientes/${c.id}`)}>
                      Ver
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ padding: '44px 20px', textAlign: 'center', color: 'var(--text-3)', fontSize: 12 }}>
                    {search ? `Sin resultados para "${search}"` : 'No hay empresas registradas'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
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
