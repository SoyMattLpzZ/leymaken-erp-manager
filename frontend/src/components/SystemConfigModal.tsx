import { useState, useEffect, type FormEvent } from 'react'
import {
  X, Settings, Users, KeyRound, Plug, Server, Copy, CheckCircle2,
  RefreshCw, Loader2, Trash2, Plus, Eye, EyeOff, AlertTriangle,
} from 'lucide-react'
import api from '@/api/client'

type Section = 'implementaciones' | 'tokens' | 'usuarios' | 'sistema'

interface AdminRow {
  id: number
  name: string
  email: string
  role: string
  created_at: string
}

interface SystemConfig {
  internal_bridge_token: string
  agent_manager_url: string
  agent_manager_token: string
  erp_v2_api_url: string
  shared_wa_enabled: boolean
  last_bridge_status: string
  last_bridge_checked_at: string | null
  admins: AdminRow[]
}

export default function SystemConfigModal({
  open,
  onClose,
  isDark,
  onToggleTheme,
}: {
  open: boolean
  onClose: () => void
  isDark: boolean
  onToggleTheme: () => void
}) {
  const [section, setSection] = useState<Section>('implementaciones')
  const [cfg, setCfg]         = useState<SystemConfig | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving]   = useState(false)
  const [testing, setTesting] = useState(false)
  const [rotating, setRotating] = useState(false)
  const [showToken, setShowToken] = useState(false)
  const [copied, setCopied]   = useState(false)
  const [msg, setMsg]         = useState<string | null>(null)
  const [err, setErr]         = useState<string | null>(null)
  const [testResult, setTestResult] = useState<{ ok: boolean; http_code: number | null; latency_ms: number; body: string } | null>(null)

  const [agentUrl, setAgentUrl]       = useState('https://agents-api.smkgroup.com.do')
  const [agentToken, setAgentToken]   = useState('')
  const [erpApiUrl, setErpApiUrl]     = useState('https://apiv2.leymaken.com')
  const [sharedWa, setSharedWa]       = useState(true)

  const [newName, setNewName]   = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newPass, setNewPass]   = useState('')

  const load = () => {
    setLoading(true)
    setErr(null)
    api.get('/system/config')
      .then((r) => {
        const d: SystemConfig = r.data
        setCfg(d)
        setAgentUrl(d.agent_manager_url || 'https://agents-api.smkgroup.com.do')
        setAgentToken(d.agent_manager_token || '')
        setErpApiUrl(d.erp_v2_api_url || 'https://apiv2.leymaken.com')
        setSharedWa(Boolean(d.shared_wa_enabled))
      })
      .catch(() => setErr('No se pudo cargar la configuración del sistema.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    if (open) {
      setMsg(null)
      setErr(null)
      setTestResult(null)
      load()
    }
  }, [open])

  if (!open) return null

  const saveBridge = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true); setErr(null); setMsg(null)
    try {
      const { data } = await api.patch('/system/config', {
        agent_manager_url: agentUrl.trim(),
        agent_manager_token: agentToken.trim(),
        erp_v2_api_url: erpApiUrl.trim(),
        shared_wa_enabled: sharedWa,
      })
      setCfg(data)
      setMsg('Configuración guardada.')
    } catch {
      setErr('Error guardando configuración.')
    } finally {
      setSaving(false)
    }
  }

  const handleTestBridge = async () => {
    setTesting(true); setErr(null); setTestResult(null)
    try {
      const { data } = await api.post('/system/test-bridge')
      setTestResult(data)
      load()
    } catch {
      setErr('No se pudo probar la conexión con Agent Manager.')
    } finally {
      setTesting(false)
    }
  }

  const handleRotate = async () => {
    if (!window.confirm('¿Rotar el token interno? Deberás actualizarlo en Agent Manager.')) return
    setRotating(true); setErr(null)
    try {
      const { data } = await api.post('/system/tokens/rotate')
      setCfg((prev) => prev ? { ...prev, internal_bridge_token: data.internal_bridge_token } : prev)
      setShowToken(true)
      setMsg('Token interno rotado.')
    } catch {
      setErr('Error rotando token.')
    } finally {
      setRotating(false)
    }
  }

  const handleCreateAdmin = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true); setErr(null); setMsg(null)
    try {
      await api.post('/system/admins', { name: newName.trim(), email: newEmail.trim(), password: newPass })
      setNewName(''); setNewEmail(''); setNewPass('')
      setMsg('Administrador creado.')
      load()
    } catch (error: unknown) {
      const m = (error as { response?: { data?: { message?: string } } })?.response?.data?.message
      setErr(m || 'No se pudo crear el administrador.')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteAdmin = async (a: AdminRow) => {
    if (!window.confirm(`¿Eliminar al administrador ${a.email}?`)) return
    try {
      await api.delete(`/system/admins/${a.id}`)
      load()
    } catch (error: unknown) {
      const m = (error as { response?: { data?: { message?: string } } })?.response?.data?.message
      setErr(m || 'No se pudo eliminar.')
    }
  }

  const NAV: { key: Section; label: string; icon: React.ReactNode }[] = [
    { key: 'implementaciones', label: 'Implementaciones', icon: <Plug size={15} /> },
    { key: 'tokens',           label: 'APIs & Tokens',    icon: <KeyRound size={15} /> },
    { key: 'usuarios',         label: 'Usuarios',         icon: <Users size={15} /> },
    { key: 'sistema',          label: 'Sistema',          icon: <Server size={15} /> },
  ]

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(0,0,0,0.58)', backdropFilter: 'blur(8px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div style={{
        background: 'var(--app-bg)', border: '1px solid var(--border-2)',
        borderRadius: 20, maxWidth: 920, width: '100%', height: '82vh', maxHeight: 700,
        display: 'flex', flexDirection: 'column', boxShadow: 'var(--shadow-modal)', overflow: 'hidden',
      }}>
        {/* Top bar */}
        <div style={{
          background: 'var(--surface)', borderBottom: '1px solid var(--border)',
          padding: '14px 22px', display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0,
        }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            background: isDark ? '#22c55e' : '#1d1d1f',
            display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', flexShrink: 0,
          }}>
            <Settings size={17} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--text-1)' }}>Configuración del sistema</div>
            <div style={{ fontSize: 12, color: 'var(--text-3)' }}>
              ERP Manager · Integraciones entre sistemas hermanos y tokens globales
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', cursor: 'pointer', color: 'var(--text-3)', padding: 6, borderRadius: 8, display: 'flex' }}
          >
            <X size={17} />
          </button>
        </div>

        {/* Body */}
        <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
          {/* Sidebar */}
          <div style={{
            width: 215, background: 'var(--surface)', borderRight: '1px solid var(--border)',
            padding: '16px 12px', display: 'flex', flexDirection: 'column', gap: 4, flexShrink: 0,
          }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-3)', padding: '0 8px 6px' }}>
              Administración
            </div>
            {NAV.map((item) => {
              const active = section === item.key
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => { setSection(item.key); setMsg(null); setErr(null) }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 9,
                    padding: '9px 11px', borderRadius: 9, border: 'none', cursor: 'pointer',
                    textAlign: 'left', width: '100%',
                    background: active ? 'var(--accent-dim)' : 'transparent',
                    color: active ? 'var(--accent)' : 'var(--text-2)',
                    fontWeight: active ? 600 : 500, fontSize: 13,
                  }}
                >
                  {item.icon}
                  {item.label}
                </button>
              )
            })}
          </div>

          {/* Content */}
          <div style={{ flex: 1, overflowY: 'auto', padding: 22, display: 'flex', flexDirection: 'column', gap: 16 }}>
            {msg && (
              <div style={{ background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 10, padding: '9px 12px', fontSize: 12.5, color: '#22c55e', display: 'flex', alignItems: 'center', gap: 7 }}>
                <CheckCircle2 size={14} /> {msg}
              </div>
            )}
            {err && (
              <div style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 10, padding: '9px 12px', fontSize: 12.5, color: '#ef4444', display: 'flex', alignItems: 'center', gap: 7 }}>
                <AlertTriangle size={14} /> {err}
              </div>
            )}

            {loading ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
                <Loader2 size={20} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent)' }} />
              </div>
            ) : section === 'implementaciones' ? (
              <form onSubmit={saveBridge} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-1)' }}>
                        Puente con Agent Manager (WhatsApp QR único)
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 2 }}>
                        Comparte clientes y la sesión de WhatsApp Evolution API para que un cliente escanee el QR una sola vez y funcione en ambos sistemas sin choques.
                      </div>
                    </div>
                    <span className={`badge ${cfg?.last_bridge_status === 'online' ? 'badge-green' : cfg?.last_bridge_status === 'unknown' ? 'badge-gray' : 'badge-amber'}`}>
                      {cfg?.last_bridge_status === 'online' ? 'Conectado' : cfg?.last_bridge_status === 'unknown' ? 'Sin probar' : cfg?.last_bridge_status}
                    </span>
                  </div>

                  <div className="two-col-grid">
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 5 }}>
                        URL API Agent Manager
                      </label>
                      <input className="input" value={agentUrl} onChange={(e) => setAgentUrl(e.target.value)} placeholder="https://agents-api.smkgroup.com.do" />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 5 }}>
                        Token puente (X-Internal-Secret)
                      </label>
                      <input className="input" type="password" value={agentToken} onChange={(e) => setAgentToken(e.target.value)} placeholder="Token compartido con Agent Manager" />
                    </div>
                  </div>

                  <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 12.5, color: 'var(--text-1)', cursor: 'pointer' }}>
                    <input type="checkbox" checked={sharedWa} onChange={(e) => setSharedWa(e.target.checked)} />
                    Habilitar sesión WhatsApp compartida (ERP envía notificaciones vía instancia de Agent Manager)
                  </label>

                  {testResult && (
                    <div style={{
                      padding: '10px 12px', borderRadius: 10, fontSize: 12, fontFamily: 'monospace',
                      background: 'var(--surface-2)', border: `1px solid ${testResult.ok ? 'rgba(34,197,94,0.35)' : 'rgba(239,68,68,0.35)'}`,
                      color: testResult.ok ? '#22c55e' : '#ef4444',
                    }}>
                      HTTP {testResult.http_code ?? 'ERR'} · {testResult.latency_ms}ms — {testResult.body}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    <button type="button" className="btn-secondary" onClick={handleTestBridge} disabled={testing}>
                      {testing ? <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} /> : <RefreshCw size={13} />}
                      Probar puente
                    </button>
                    <button type="submit" className="btn-primary" disabled={saving}>
                      {saving ? 'Guardando...' : 'Guardar conexión'}
                    </button>
                  </div>
                </div>
              </form>
            ) : section === 'tokens' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-1)' }}>
                      API Interna del ERP Manager (Exponer clientes a sistemas hermanos)
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 2 }}>
                      Usa este token en el header <code>X-Internal-Secret</code> desde Agent Manager para consultar el directorio maestro de clientes del ERP sin duplicarlos.
                    </div>
                  </div>

                  <div style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 12px', fontFamily: 'monospace', fontSize: 12, color: 'var(--text-2)' }}>
                    GET https://erp.smkgroup.com.do/api/internal/clients
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input
                      className="input"
                      readOnly
                      type={showToken ? 'text' : 'password'}
                      value={cfg?.internal_bridge_token ?? ''}
                      style={{ fontFamily: 'monospace', fontSize: 12.5 }}
                    />
                    <button type="button" className="btn-secondary" onClick={() => setShowToken((v) => !v)} title="Mostrar/ocultar">
                      {showToken ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => {
                        if (!cfg?.internal_bridge_token) return
                        navigator.clipboard.writeText(cfg.internal_bridge_token)
                        setCopied(true)
                        setTimeout(() => setCopied(false), 1800)
                      }}
                    >
                      <Copy size={13} /> {copied ? 'Copiado' : 'Copiar'}
                    </button>
                    <button type="button" className="btn-ghost" onClick={handleRotate} disabled={rotating} title="Rotar token">
                      <RefreshCw size={13} style={{ animation: rotating ? 'spin 1s linear infinite' : 'none' }} />
                    </button>
                  </div>
                </div>
              </div>
            ) : section === 'usuarios' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-1)' }}>
                    Administradores de ERP Manager ({cfg?.admins.length ?? 0})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {(cfg?.admins ?? []).map((a) => (
                      <div key={a.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)' }}>{a.name}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-3)' }}>{a.email} · {a.role}</div>
                        </div>
                        <button type="button" className="btn-ghost" onClick={() => handleDeleteAdmin(a)} style={{ color: '#ef4444' }}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <form onSubmit={handleCreateAdmin} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-1)' }}>Nuevo administrador</div>
                  <div className="two-col-grid">
                    <input className="input" placeholder="Nombre" value={newName} onChange={(e) => setNewName(e.target.value)} required />
                    <input className="input" type="email" placeholder="Correo" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required />
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input className="input" type="password" placeholder="Contraseña (mín. 6)" value={newPass} onChange={(e) => setNewPass(e.target.value)} required minLength={6} />
                    <button type="submit" className="btn-primary" disabled={saving} style={{ flexShrink: 0 }}>
                      <Plus size={14} /> Agregar
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <form onSubmit={saveBridge} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-1)' }}>Entorno y apariencia</div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 5 }}>
                    API Base ERP v2
                  </label>
                  <input className="input" value={erpApiUrl} onChange={(e) => setErpApiUrl(e.target.value)} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)' }}>Tema visual</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-3)' }}>Actual: {isDark ? 'Oscuro' : 'Claro'}</div>
                  </div>
                  <button type="button" className="btn-secondary" onClick={onToggleTheme}>
                    Cambiar a {isDark ? 'claro' : 'oscuro'}
                  </button>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" className="btn-primary" disabled={saving}>
                    Guardar
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
