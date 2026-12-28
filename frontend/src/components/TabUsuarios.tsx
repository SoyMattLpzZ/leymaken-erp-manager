import { useCallback, useEffect, useState } from 'react'
import { CheckCircle, Copy, ExternalLink, Loader2, Power, PowerOff, RefreshCw, RotateCcw, Users } from 'lucide-react'
import api from '@/api/client'
import type { Suite, TenantUserSummary } from '@/types'
import { getPortalUrl } from '@/utils/portal'

const ROLES: Record<string, string> = {
  admin:    'Administrador',
  manager:  'Gerente',
  operator: 'Operador',
  viewer:   'Solo lectura',
}

const fecha = (d: string | null) => d
  ? new Date(d).toLocaleString('es-DO', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
  : 'Nunca ha entrado'

const mensaje = (err: unknown, porDefecto: string) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? porDefecto

/** Usuarios reales del cliente: los mismos que administra él en su ERP, en Configuración → Usuarios. */
export default function TabUsuarios({ clienteId, clienteSlug, suites, onUsersUpdated }: {
  clienteId: number
  clienteSlug: string
  suites: Pick<Suite, 'id' | 'slug' | 'nombre'>[]
  onUsersUpdated: (users: TenantUserSummary[]) => void
}) {
  const [users, setUsers]     = useState<TenantUserSummary[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [busyId, setBusyId]   = useState<number | null>(null)
  const [confirmId, setConfirmId] = useState<number | null>(null)
  const [nueva, setNueva]     = useState<{ email: string; pass: string } | null>(null)
  const [error, setError]     = useState<string | null>(null)
  const [copiado, setCopiado] = useState<string | null>(null)

  const cargar = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { data } = await api.get(`/clientes/${clienteId}/tenant-users`)
      setUsers(data)
    } catch (err) {
      setError(mensaje(err, 'No se pudieron cargar los usuarios. Intenta de nuevo.'))
    } finally { setLoading(false) }
  }, [clienteId])

  useEffect(() => { void cargar() }, [cargar])

  const copiar = async (texto: string) => {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(texto)
      setTimeout(() => setCopiado(null), 1800)
    } catch { setError('El navegador no permitió copiar.') }
  }

  const resetear = async (u: TenantUserSummary) => {
    setConfirmId(null)
    setBusyId(u.id)
    setError(null)
    try {
      const { data } = await api.post(`/clientes/${clienteId}/tenant-users/${u.id}/reset-password`)
      setNueva({ email: data.email, pass: data.password })
      await cargar()
    } catch (err) {
      setError(mensaje(err, 'No se pudo crear la clave nueva.'))
    } finally { setBusyId(null) }
  }

  const alternar = async (u: TenantUserSummary) => {
    setBusyId(u.id)
    setError(null)
    try {
      const { data } = await api.patch(`/clientes/${clienteId}/tenant-users/${u.id}/toggle`)
      const lista = (users ?? []).map((x) => x.id === u.id ? { ...x, active: Boolean(data.active) } : x)
      setUsers(lista)
      onUsersUpdated(lista)
    } catch (err) {
      setError(mensaje(err, 'No se pudo cambiar el estado del usuario.'))
    } finally { setBusyId(null) }
  }

  const activos = (users ?? []).filter((u) => u.active).length

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 600, color: 'var(--text-1)' }}>
              <Users size={15} /> Usuarios del cliente
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 4 }}>
              {users ? `${users.length} en total, ${activos} con acceso. ` : ''}
              El cliente los crea y edita en su ERP, en Configuración, Usuarios.
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {suites.map((s) => (
              <a key={s.id} className="btn-ghost" href={getPortalUrl(clienteSlug, s.slug, suites)} target="_blank" rel="noreferrer">
                <ExternalLink size={11} /> Abrir {s.nombre}
              </a>
            ))}
            <button type="button" className="btn-secondary" onClick={() => void cargar()} disabled={loading}>
              <RefreshCw size={11} style={loading ? { animation: 'spin 1s linear infinite' } : undefined} /> Actualizar
            </button>
          </div>
        </div>

        {error && (
          <div role="alert" style={{ background: 'rgba(255,69,58,0.08)', border: '1px solid rgba(255,69,58,0.2)', borderRadius: 9, padding: '9px 12px', fontSize: 12, color: '#ff453a' }}>
            {error}
          </div>
        )}

        {nueva && (
          <div role="status" style={{ background: 'rgba(52,211,153,0.08)', border: '1px solid rgba(52,211,153,0.25)', borderRadius: 9, padding: '10px 12px', fontSize: 12, color: 'var(--text-2)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div>
              Clave temporal de <strong style={{ color: 'var(--text-1)' }}>{nueva.email}</strong>. Cópiala y pásasela: al entrar, el ERP le pide poner la suya.
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <code style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)' }}>{nueva.pass}</code>
              <button type="button" className="btn-ghost" onClick={() => void copiar(nueva.pass)}>
                {copiado === nueva.pass ? <><CheckCircle size={11} /> Copiada</> : <><Copy size={11} /> Copiar clave</>}
              </button>
              <button type="button" className="btn-ghost" onClick={() => setNueva(null)}>Ya la guardé</button>
            </div>
          </div>
        )}

        {!users && loading && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
            <Loader2 size={18} style={{ animation: 'spin 1s linear infinite', color: 'var(--text-3)' }} />
          </div>
        )}

        {users && users.length === 0 && (
          <div style={{ fontSize: 12.5, color: 'var(--text-3)', padding: '8px 0' }}>
            Este cliente todavía no tiene usuarios. Crea el primero en General, con "Crear admin temporal".
          </div>
        )}

        {users?.map((u) => {
          const ocupado = busyId === u.id
          return (
            <div key={u.id} style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '11px 0', borderTop: '1px solid var(--border)' }}>
              <div style={{ flex: '1 1 240px', minWidth: 0, opacity: u.active ? 1 : 0.6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)' }}>{u.name || u.email}</span>
                  <span className="badge badge-blue">{ROLES[u.role] ?? u.role}</span>
                  {!u.active && <span className="badge badge-red">Sin acceso</span>}
                  {u.active && u.is_first_login && <span className="badge badge-amber">Falta que ponga su clave</span>}
                </div>
                <button type="button" onClick={() => void copiar(u.email)} title="Copiar correo"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, maxWidth: '100%', marginTop: 4, padding: 0, background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, color: 'var(--text-2)' }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{u.email}</span>
                  {copiado === u.email ? <CheckCircle size={11} /> : <Copy size={11} />}
                </button>
                <div style={{ fontSize: 11.5, color: 'var(--text-3)', marginTop: 3 }}>Último acceso: {fecha(u.last_login_at)}</div>
              </div>
              {confirmId === u.id ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: 12, color: 'var(--text-2)' }}>
                  Su clave actual dejará de servir.
                  <button type="button" className="btn-primary" onClick={() => void resetear(u)}>Crear clave</button>
                  <button type="button" className="btn-ghost" onClick={() => setConfirmId(null)}>Cancelar</button>
                </div>
              ) : (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button type="button" className="btn-ghost" disabled={ocupado} onClick={() => setConfirmId(u.id)}>
                    {ocupado ? <Loader2 size={11} style={{ animation: 'spin 1s linear infinite' }} /> : <RotateCcw size={11} />} Clave nueva
                  </button>
                  <button type="button" className="btn-ghost" disabled={ocupado} onClick={() => void alternar(u)} style={{ color: u.active ? '#ef4444' : undefined }}>
                    {u.active ? <><PowerOff size={11} /> Quitar acceso</> : <><Power size={11} /> Dar acceso</>}
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
