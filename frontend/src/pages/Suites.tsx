import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Loader2, Database, Key, ExternalLink, Plus, Copy,
  Trash2, RefreshCw, CheckCircle, X, Rocket, Pause, Play,
  Boxes, SlidersHorizontal, Layers,
} from 'lucide-react'
import api from '@/api/client'
import type { Suite, Cliente, ClienteStatus, ModuleItem, ClienteModuleItem } from '@/types'
import { getPortalHost, getPortalUrl } from '@/utils/portal'

type CenterTab = 'suites' | 'modulos' | 'cross' | 'infra'

const SUITE_META: Record<string, { badge: string; accent: string }> = {
  commerce:     { badge: 'badge-green',  accent: '#34d399' },
  ecommerce:    { badge: 'badge-green',  accent: '#10b981' },
  construccion: { badge: 'badge-amber',  accent: '#f59e0b' },
  agrimensura:  { badge: 'badge-teal',   accent: '#14b8a6' },
  prestamos:    { badge: 'badge-violet', accent: '#8b5cf6' },
  gerencia:     { badge: 'badge-amber',  accent: '#f59e0b' },
  booking:      { badge: 'badge-sky',    accent: '#0ea5e9' },
}

const ORIGIN_LABELS: Record<string, string> = {
  core:               'Core',
  addon_web:          'Add-ons · Web & Storefront',
  addon_ai:           'Add-ons · Agentes IA & Notificaciones',
  addon_infra:        'Add-ons · Fiscal & Infraestructura',
  addon_inmobiliaria: 'Add-ons · Inmobiliaria',
  commerce:           'Commerce',
  gerencia:           'Gerencia',
  booking:            'Booking',
  construccion:       'Construcción',
  agrimensura:        'Agrimensura',
  prestamos:          'Préstamos',
  ecommerce:          'eCommerce',
  addon:              'Add-ons transversales',
}

const ORIGIN_ORDER = Object.keys(ORIGIN_LABELS)

function sortOriginEntries<T>(entries: [string, T][]): [string, T][] {
  return [...entries].sort(([a], [b]) => {
    const ia = ORIGIN_ORDER.indexOf(a)
    const ib = ORIGIN_ORDER.indexOf(b)
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib)
  })
}

interface ApiKeyRow {
  id: number
  key_prefix: string
  created_at: string
  last_used_at: string | null
}

interface KeysModalState {
  cliente: Cliente
  keys: ApiKeyRow[]
  loading: boolean
  newKey: string | null
  generating: boolean
  error: string | null
}

export default function Suites() {
  const [activeTab, setActiveTab]         = useState<CenterTab>('suites')
  const [suites, setSuites]               = useState<Suite[]>([])
  const [modules, setModules]             = useState<ModuleItem[]>([])
  const [clientes, setClientes]           = useState<Cliente[]>([])
  const [filterSuite, setFilter]          = useState<string>('all')
  const [loading, setLoading]             = useState(true)
  const [error, setError]                 = useState<string | null>(null)
  const [copied, setCopied]               = useState<string | null>(null)
  const [busySuiteId, setBusySuiteId]     = useState<number | null>(null)

  // Suite module editor state
  const [selectedSuiteId, setSelectedSuiteId] = useState<number | null>(null)
  const [savingSuiteMods, setSavingSuiteMods] = useState(false)
  const [showNewMod, setShowNewMod]           = useState(false)
  const [newMod, setNewMod] = useState({
    nombre: '', slug: '', origin_suite_slug: 'addon', categoria: 'General', descripcion: '', is_addon: true,
  })
  const [savingNewMod, setSavingNewMod] = useState(false)

  // Cross-suite client-suite module editor state (format: "clienteId:suiteId")
  const [selectedClientSuiteKey, setSelectedClientSuiteKey] = useState<string>('')
  const [clienteModules, setClienteModules]       = useState<ClienteModuleItem[]>([])
  const [loadingCliMods, setLoadingCliMods]       = useState(false)
  const [savingCliMods, setSavingCliMods]         = useState(false)

  const clientSuiteOptions = clientes.flatMap((c) => {
    const list = (c.suites && c.suites.length > 0) ? c.suites : (c.suite ? [c.suite] : [])
    return list.map((s) => ({
      key: `${c.id}:${s.id}`,
      clienteId: c.id,
      suiteId: s.id,
      label: `${c.nombre}${c.is_demo ? ' (DEMO)' : ''} — ${s.nombre}`,
    }))
  })

  const parseClientSuiteKey = (key: string): { clienteId: number; suiteId: number } | null => {
    const [cid, sid] = key.split(':').map(Number)
    if (!cid || !sid) return null
    return { clienteId: cid, suiteId: sid }
  }

  // API Keys modal state
  const [keysModal, setKeysModal] = useState<KeysModalState | null>(null)
  const navigate                  = useNavigate()

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    Promise.all([api.get('/suites'), api.get('/modules'), api.get('/clientes')])
      .then(([s, m, c]) => {
        setSuites(s.data)
        setModules(m.data)
        setClientes(c.data)
        if (s.data.length > 0) {
          setSelectedSuiteId((prev) => prev ?? s.data[0].id)
        }
        if (c.data.length > 0) {
          const first = c.data[0]
          const firstSuiteId = first.suites?.[0]?.id ?? first.suite?.id ?? first.suite_id
          if (firstSuiteId) {
            setSelectedClientSuiteKey((prev) => prev || `${first.id}:${firstSuiteId}`)
          }
        }
      })
      .catch(() => setError('No se pudieron cargar las suites, módulos y clientes.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    const parsed = parseClientSuiteKey(selectedClientSuiteKey)
    if (!parsed) { setClienteModules([]); return }
    setLoadingCliMods(true)
    api.get(`/clientes/${parsed.clienteId}/modules`, { params: { suite_id: parsed.suiteId } })
      .then((r) => setClienteModules(r.data.modules ?? []))
      .catch(() => setClienteModules([]))
      .finally(() => setLoadingCliMods(false))
  }, [selectedClientSuiteKey])

  useEffect(() => {
    if (!keysModal) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setKeysModal(null) }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [keysModal])

  const copyText = (text: string, id?: string) => {
    navigator.clipboard.writeText(text)
    setCopied(id ?? text)
    setTimeout(() => setCopied(null), 2000)
  }

  // ── Demo actions ──────────────────────────────────────────────────────────
  const launchDemo = async (suite: Suite) => {
    setBusySuiteId(suite.id)
    setError(null)
    try {
      const { data: demo } = await api.post(`/suites/${suite.id}/demo`, { days: 30 })
      setSuites((prev) => prev.map((s) => s.id === suite.id ? { ...s, demo } : s))
      setClientes((prev) => {
        const exists = prev.some((c) => c.id === demo.id)
        return exists ? prev.map((c) => c.id === demo.id ? demo : c) : [demo, ...prev]
      })
    } catch {
      setError(`No se pudo lanzar la demo de ${suite.nombre}.`)
    } finally {
      setBusySuiteId(null)
    }
  }

  const toggleDemo = async (suite: Suite) => {
    setBusySuiteId(suite.id)
    setError(null)
    try {
      const { data: demo } = await api.patch(`/suites/${suite.id}/demo/toggle`)
      setSuites((prev) => prev.map((s) => s.id === suite.id ? { ...s, demo } : s))
      setClientes((prev) => prev.map((c) => c.id === demo.id ? demo : c))
    } catch {
      setError(`No se pudo cambiar el estado de la demo de ${suite.nombre}.`)
    } finally {
      setBusySuiteId(null)
    }
  }

  // ── Suite modules editor ──────────────────────────────────────────────────
  const selectedSuite = suites.find((s) => s.id === selectedSuiteId) ?? suites[0] ?? null
  const selectedSuiteModIds = new Set((selectedSuite?.modules ?? []).map((m) => m.id))

  const toggleSuiteModule = async (modId: number) => {
    if (!selectedSuite) return
    const next = new Set(selectedSuiteModIds)
    if (next.has(modId)) next.delete(modId)
    else next.add(modId)

    setSavingSuiteMods(true)
    setError(null)
    try {
      const { data: updated } = await api.patch(`/suites/${selectedSuite.id}/modules`, {
        module_ids: Array.from(next),
      })
      setSuites((prev) => prev.map((s) => s.id === updated.id ? updated : s))
    } catch {
      setError('No se pudo actualizar los módulos de la suite.')
    } finally {
      setSavingSuiteMods(false)
    }
  }

  const handleCreateModule = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingNewMod(true)
    setError(null)
    try {
      const { data } = await api.post('/modules', {
        ...newMod,
        suite_ids: selectedSuite && !newMod.is_addon ? [selectedSuite.id] : [],
      })
      setModules((prev) => [...prev, data])
      setNewMod({ nombre: '', slug: '', origin_suite_slug: 'addon', categoria: 'General', descripcion: '', is_addon: true })
      setShowNewMod(false)
      load()
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg ?? 'No se pudo crear el módulo.')
    } finally {
      setSavingNewMod(false)
    }
  }

  // ── Cross-suite client-suite module toggle ────────────────────────────────
  const toggleClienteModule = async (mod: ClienteModuleItem) => {
    const parsed = parseClientSuiteKey(selectedClientSuiteKey)
    if (!parsed) return
    const nextIds = mod.enabled
      ? clienteModules.filter((m) => m.enabled && m.id !== mod.id).map((m) => m.id)
      : [...clienteModules.filter((m) => m.enabled).map((m) => m.id), mod.id]

    setSavingCliMods(true)
    setError(null)
    try {
      const { data } = await api.patch(`/clientes/${parsed.clienteId}/modules`, {
        suite_id: parsed.suiteId,
        enabled_module_ids: nextIds,
      })
      setClienteModules(data.modules ?? [])
    } catch {
      setError('No se pudo guardar la asignación de módulos.')
    } finally {
      setSavingCliMods(false)
    }
  }

  const toggleClienteSection = async (list: ClienteModuleItem[]) => {
    const parsed = parseClientSuiteKey(selectedClientSuiteKey)
    if (!parsed || list.length === 0) return
    const allEnabled = list.every((m) => m.enabled)
    const sectionIds = new Set(list.map((m) => m.id))
    const currentEnabled = clienteModules.filter((m) => m.enabled).map((m) => m.id)
    const nextIds = allEnabled
      ? currentEnabled.filter((id) => !sectionIds.has(id))
      : Array.from(new Set([...currentEnabled, ...list.map((m) => m.id)]))

    setSavingCliMods(true)
    setError(null)
    try {
      const { data } = await api.patch(`/clientes/${parsed.clienteId}/modules`, {
        suite_id: parsed.suiteId,
        enabled_module_ids: nextIds,
      })
      setClienteModules(data.modules ?? [])
    } catch {
      setError('No se pudo guardar la asignación de módulos.')
    } finally {
      setSavingCliMods(false)
    }
  }

  // ── API Keys modal ────────────────────────────────────────────────────────
  const openKeysModal = async (cliente: Cliente) => {
    setKeysModal({ cliente, keys: [], loading: true, newKey: null, generating: false, error: null })
    try {
      const res = await api.get(`/clientes/${cliente.id}/api-keys`)
      setKeysModal((m) => m ? { ...m, keys: res.data, loading: false } : null)
    } catch {
      setKeysModal((m) => m ? { ...m, keys: [], loading: false, error: 'Error al cargar las API keys.' } : null)
    }
  }

  const generateKey = async () => {
    if (!keysModal) return
    setKeysModal((m) => m ? { ...m, generating: true, error: null } : null)
    try {
      const res = await api.post(`/clientes/${keysModal.cliente.id}/api-keys`, {
        name: 'Default',
        scopes: ['catalog', 'orders', 'clients'],
      })
      const keysRes = await api.get(`/clientes/${keysModal.cliente.id}/api-keys`)
      setKeysModal((m) => m ? {
        ...m,
        keys: keysRes.data,
        newKey: res.data.plain_key ?? res.data.key ?? null,
        generating: false,
      } : null)
    } catch {
      setKeysModal((m) => m ? { ...m, generating: false, error: 'No se pudo generar la API key.' } : null)
    }
  }

  const revokeKey = async (keyId: number) => {
    if (!keysModal) return
    try {
      await api.delete(`/clientes/${keysModal.cliente.id}/api-keys/${keyId}`)
      setKeysModal((m) => m ? { ...m, keys: m.keys.filter((k) => k.id !== keyId), newKey: null, error: null } : null)
    } catch {
      setKeysModal((m) => m ? { ...m, error: 'No se pudo revocar la API key.' } : null)
    }
  }

  const filteredInfra = filterSuite === 'all'
    ? clientes.filter((c) => c.suite)
    : clientes.filter((c) => c.suite?.slug === filterSuite)

  const groupedModules = modules.reduce<Record<string, ModuleItem[]>>((acc, m) => {
    const key = m.origin_suite_slug ?? 'addon'
    if (!acc[key]) acc[key] = []
    acc[key].push(m)
    return acc
  }, {})

  const activeDemosCount = suites.filter((s) => s.demo && s.demo.status === 'activo').length

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 80 }}>
      <Loader2 size={22} style={{ animation: 'spin 1s linear infinite', color: 'var(--text-3)' }} />
    </div>
  )

  const TABS: { id: CenterTab; label: string; icon: React.ReactNode }[] = [
    { id: 'suites',  label: `Suites y Demos (${activeDemosCount}/${suites.length})`, icon: <Rocket size={13} strokeWidth={1.75} /> },
    { id: 'modulos', label: `Módulos (${modules.length})`,                         icon: <Boxes size={13} strokeWidth={1.75} /> },
    { id: 'cross',   label: 'Cross-suite Clientes',                                icon: <SlidersHorizontal size={13} strokeWidth={1.75} /> },
    { id: 'infra',   label: 'Infra (DB y Keys)',                                   icon: <Database size={13} strokeWidth={1.75} /> },
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: 21, fontWeight: 700, color: 'var(--text-1)', margin: 0, letterSpacing: '-0.5px' }}>
            Centro
          </h1>
          <p style={{ fontSize: 12, color: 'var(--text-3)', margin: '4px 0 0' }}>
            {suites.length} suites · {modules.length} módulos · {activeDemosCount} demos activas
          </p>
        </div>
        <button className="btn-secondary" onClick={load} style={{ gap: 6, padding: '7px 13px', fontSize: 12 }}>
          <RefreshCw size={12} strokeWidth={2} />
          Actualizar
        </button>
      </div>

      {/* Tabs */}
      <div className="table-scroll" style={{ borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', gap: 4, minWidth: 'max-content' }}>
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '9px 14px',
                background: 'transparent', border: 'none', cursor: 'pointer',
                fontSize: 12, fontWeight: activeTab === t.id ? 600 : 400,
                color: activeTab === t.id ? 'var(--text-1)' : 'var(--text-3)',
                borderBottom: `2px solid ${activeTab === t.id ? 'var(--accent)' : 'transparent'}`,
                marginBottom: -1,
              }}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div style={{ background: 'rgba(255,69,58,0.08)', border: '1px solid rgba(255,69,58,0.2)', borderRadius: 10, padding: '10px 14px', fontSize: 12, color: '#ff453a', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span>{error}</span>
          <button className="btn-ghost" onClick={load}>Reintentar</button>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          TAB 1: SUITES Y DEMOS
         ═══════════════════════════════════════════════════════════════ */}
      {activeTab === 'suites' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 14 }}>
          {suites.map((s) => {
            const meta   = SUITE_META[s.slug] ?? { badge: 'badge-gray', accent: '#636366' }
            const demo   = s.demo
            const isBusy = busySuiteId === s.id
            const mods   = s.modules ?? []
            const demoHost = demo ? getPortalHost(demo.slug, s.slug) : ''
            const demoUrl  = demo ? getPortalUrl(demo.slug, s.slug) : ''
            const shareText = demo
              ? `Demo ${s.nombre} — Leymaken ERP\nURL: ${demoUrl}\nUsuario: ${demo.demo_email ?? demo.email}\nClave: ${demo.demo_password ?? '—'}`
              : ''

            return (
              <div key={s.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Suite top */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className={`badge ${meta.badge}`}>{s.nombre}</span>
                      <span style={{ fontSize: 11, color: 'var(--text-3)' }}>
                        {s.clientes_count} cliente{s.clientes_count !== 1 ? 's' : ''}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 6 }}>
                      {s.descripcion}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => { setSelectedSuiteId(s.id); setActiveTab('modulos') }}
                    title="Configurar módulos de esta suite"
                  >
                    <Layers size={11} /> {mods.length} mód.
                  </button>
                </div>

                {/* Base modules preview */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {mods.slice(0, 6).map((m) => (
                    <span key={m.id} style={{ fontSize: 10, padding: '2px 8px', borderRadius: 12, background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--text-2)' }}>
                      {m.nombre}
                    </span>
                  ))}
                  {mods.length > 6 && (
                    <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 12, background: 'var(--surface-2)', color: 'var(--text-3)' }}>
                      +{mods.length - 6} más
                    </span>
                  )}
                </div>

                {/* Demo box */}
                <div style={{
                  marginTop: 'auto',
                  padding: '12px',
                  borderRadius: 10,
                  background: 'var(--surface-2)',
                  border: '1px solid var(--border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-1)' }}>
                      Entorno Demo
                    </span>
                    {demo ? (
                      <StatusBadge status={demo.status} />
                    ) : (
                      <span className="badge badge-gray">Sin lanzar</span>
                    )}
                  </div>

                  {demo ? (
                    <>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11, fontFamily: 'monospace' }}>
                        <a
                          href={demoUrl}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                        >
                          {demoHost} <ExternalLink size={10} />
                        </a>
                        <div style={{ color: 'var(--text-2)' }}>
                          Usuario: <span style={{ color: 'var(--text-1)' }}>{demo.demo_email ?? demo.email}</span>
                        </div>
                        <div style={{ color: 'var(--text-2)' }}>
                          Clave: <span style={{ color: 'var(--text-1)' }}>{demo.demo_password ?? '—'}</span>
                        </div>
                        {demo.demo_expires_at && (
                          <div style={{ color: 'var(--text-3)', fontFamily: 'inherit', fontSize: 10 }}>
                            Expira: {new Date(demo.demo_expires_at).toLocaleDateString('es-DO')}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => copyText(shareText, `demo-${s.id}`)}
                          style={{ padding: '5px 10px', fontSize: 11 }}
                        >
                          {copied === `demo-${s.id}` ? <><CheckCircle size={11} /> Copiado</> : <><Copy size={11} /> Copiar acceso</>}
                        </button>
                        <button
                          type="button"
                          className="btn-ghost"
                          disabled={isBusy}
                          onClick={() => launchDemo(s)}
                          title="Regenerar credenciales y extender 30 días"
                        >
                          <RefreshCw size={11} /> Resetear
                        </button>
                        <button
                          type="button"
                          className="btn-ghost"
                          disabled={isBusy}
                          onClick={() => toggleDemo(s)}
                        >
                          {demo.status === 'activo' ? <><Pause size={11} /> Pausar</> : <><Play size={11} /> Activar</>}
                        </button>
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => navigate(`/clientes/${demo.id}`)}
                        >
                          Detalle
                        </button>
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={isBusy}
                      onClick={() => launchDemo(s)}
                      style={{ justifyContent: 'center', width: '100%' }}
                    >
                      {isBusy
                        ? <><Loader2 size={12} style={{ animation: 'spin 1s linear infinite' }} /> Lanzando...</>
                        : <><Rocket size={12} /> Lanzar demo de {s.nombre}</>}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          TAB 2: CATALOGO DE MODULOS + MATRIZ POR SUITE
         ═══════════════════════════════════════════════════════════════ */}
      {activeTab === 'modulos' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-1)' }}>
                  Módulos incluidos por suite
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 2 }}>
                  Selecciona una suite y marca los módulos que incluye por defecto (puedes combinar módulos de cualquier suite)
                </div>
              </div>
              <button type="button" className="btn-primary" onClick={() => setShowNewMod((v) => !v)} style={{ padding: '6px 12px', fontSize: 12 }}>
                <Plus size={12} /> Nuevo módulo
              </button>
            </div>

            {showNewMod && (
              <form onSubmit={handleCreateModule} style={{ padding: 14, borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="two-col-grid" style={{ gap: 10 }}>
                  <input
                    className="input"
                    placeholder="Nombre (ej: Nómina)"
                    value={newMod.nombre}
                    onChange={(e) => {
                      const v = e.target.value
                      const slug = v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '')
                      setNewMod((m) => ({ ...m, nombre: v, slug }))
                    }}
                    required
                  />
                  <input
                    className="input"
                    placeholder="slug_modulo"
                    value={newMod.slug}
                    onChange={(e) => setNewMod((m) => ({ ...m, slug: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') }))}
                    required
                  />
                  <select
                    className="input"
                    value={newMod.origin_suite_slug}
                    onChange={(e) => setNewMod((m) => ({ ...m, origin_suite_slug: e.target.value }))}
                  >
                    {Object.entries(ORIGIN_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>{label}</option>
                    ))}
                  </select>
                  <input
                    className="input"
                    placeholder="Descripción breve"
                    value={newMod.descripcion}
                    onChange={(e) => setNewMod((m) => ({ ...m, descripcion: e.target.value }))}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-2)', cursor: 'pointer' }}>
                    <input type="checkbox" checked={newMod.is_addon} onChange={(e) => setNewMod((m) => ({ ...m, is_addon: e.target.checked }))} />
                    Es módulo adicional (add-on)
                  </label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="btn-ghost" onClick={() => setShowNewMod(false)}>Cancelar</button>
                    <button type="submit" className="btn-primary" disabled={savingNewMod}>
                      {savingNewMod ? 'Creando...' : 'Crear módulo'}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Suite selector chips */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {suites.map((s) => {
                const meta = SUITE_META[s.slug] ?? { accent: '#636366' }
                return (
                  <FilterChip
                    key={s.id}
                    active={selectedSuite?.id === s.id}
                    accent={meta.accent}
                    onClick={() => setSelectedSuiteId(s.id)}
                  >
                    {s.nombre} · {(s.modules ?? []).length}
                  </FilterChip>
                )
              })}
            </div>
          </div>

          {/* Modules grouped by origin */}
          {selectedSuite && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {sortOriginEntries(Object.entries(groupedModules)).map(([origin, list]) => (
                <div key={origin} className="card">
                  <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: 0.5, textTransform: 'uppercase', color: 'var(--text-3)', marginBottom: 10 }}>
                    {ORIGIN_LABELS[origin] ?? origin}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {list.map((m) => {
                      const active = selectedSuiteModIds.has(m.id)
                      return (
                        <button
                          key={m.id}
                          type="button"
                          disabled={savingSuiteMods}
                          onClick={() => toggleSuiteModule(m.id)}
                          title={m.descripcion ?? m.nombre}
                          style={{
                            display: 'inline-flex', alignItems: 'center', gap: 6,
                            padding: '6px 12px', borderRadius: 20,
                            cursor: savingSuiteMods ? 'wait' : 'pointer',
                            background: active ? 'rgba(5,150,105,0.14)' : 'var(--surface-2)',
                            border: `1px solid ${active ? 'rgba(5,150,105,0.45)' : 'var(--border)'}`,
                            fontSize: 12, fontWeight: active ? 600 : 400,
                            color: active ? 'var(--text-1)' : 'var(--text-2)',
                          }}
                        >
                          <span style={{ width: 6, height: 6, borderRadius: '50%', background: active ? '#22c55e' : 'var(--text-muted)' }} />
                          {m.nombre}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          TAB 3: CROSS-SUITE POR CLIENTE
         ═══════════════════════════════════════════════════════════════ */}
      {activeTab === 'cross' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-1)' }}>
                Asignación modular por suite (Cross-suite)
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 2 }}>
                Configura de forma independiente los módulos de cada suite habilitada para cada empresa
              </div>
            </div>
            <select
              className="input"
              aria-label="Seleccionar suite de empresa"
              style={{ width: 'auto', minWidth: 260 }}
              value={selectedClientSuiteKey}
              onChange={(e) => setSelectedClientSuiteKey(e.target.value)}
            >
              {clientSuiteOptions.length === 0 && <option value="">Sin suites activas registradas</option>}
              {clientSuiteOptions.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {clientes.length === 0 ? (
            <div className="card" style={{ padding: 40, textAlign: 'center', color: 'var(--text-3)', fontSize: 12 }}>
              Lanza una demo en la pestaña "Suites y Demos" o registra una empresa para configurar sus módulos adicionales.
            </div>
          ) : loadingCliMods ? (
            <div className="card" style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
              <Loader2 size={18} style={{ animation: 'spin 1s linear infinite', color: 'var(--text-3)' }} />
            </div>
          ) : (
            <>
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)' }}>Incluidos en su suite</span>
                  <span className="badge badge-green">
                    {clienteModules.filter((m) => m.in_suite && m.enabled).length} / {clienteModules.filter((m) => m.in_suite).length}
                  </span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {clienteModules.filter((m) => m.in_suite).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      disabled={savingCliMods}
                      onClick={() => toggleClienteModule(m)}
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: 6,
                        padding: '6px 12px', borderRadius: 20, cursor: savingCliMods ? 'wait' : 'pointer',
                        background: m.enabled ? 'rgba(5,150,105,0.14)' : 'var(--surface-2)',
                        border: `1px solid ${m.enabled ? 'rgba(5,150,105,0.45)' : 'var(--border)'}`,
                        fontSize: 12, fontWeight: m.enabled ? 600 : 400,
                        color: m.enabled ? 'var(--text-1)' : 'var(--text-3)',
                      }}
                    >
                      <span style={{ width: 6, height: 6, borderRadius: '50%', background: m.enabled ? '#22c55e' : 'var(--text-muted)' }} />
                      {m.nombre}
                    </button>
                  ))}
                </div>
              </div>

              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)' }}>
                    Módulos adicionales (otras suites y add-ons)
                  </span>
                  <span className="badge badge-violet">
                    {clienteModules.filter((m) => !m.in_suite && m.enabled).length} activos
                  </span>
                </div>

                {sortOriginEntries(Object.entries(
                  clienteModules
                    .filter((m) => !m.in_suite)
                    .reduce<Record<string, ClienteModuleItem[]>>((acc, m) => {
                      const k = m.origin_suite_slug ?? 'addon'
                      if (!acc[k]) acc[k] = []
                      acc[k].push(m)
                      return acc
                    }, {})
                )).map(([origin, list]) => {
                  const allSelected = list.every((m) => m.enabled)
                  return (
                  <div key={origin}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                      <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: 0.5, textTransform: 'uppercase', color: 'var(--text-3)' }}>
                        {ORIGIN_LABELS[origin] ?? origin}
                      </div>
                      <button
                        type="button"
                        disabled={savingCliMods}
                        onClick={() => toggleClienteSection(list)}
                        style={{
                          background: 'transparent', border: 'none', padding: '2px 6px', borderRadius: 6,
                          fontSize: 11, fontWeight: 600, cursor: savingCliMods ? 'wait' : 'pointer',
                          color: allSelected ? 'var(--text-3)' : '#8b5cf6',
                        }}
                      >
                        {allSelected ? 'Quitar todos' : 'Seleccionar todos'}
                      </button>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {list.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          disabled={savingCliMods}
                          onClick={() => toggleClienteModule(m)}
                          style={{
                            display: 'inline-flex', alignItems: 'center', gap: 6,
                            padding: '6px 12px', borderRadius: 20, cursor: savingCliMods ? 'wait' : 'pointer',
                            background: m.enabled ? 'rgba(139,92,246,0.16)' : 'var(--surface-2)',
                            border: `1px solid ${m.enabled ? 'rgba(139,92,246,0.45)' : 'var(--border)'}`,
                            fontSize: 12, fontWeight: m.enabled ? 600 : 400,
                            color: m.enabled ? 'var(--text-1)' : 'var(--text-2)',
                          }}
                        >
                          <span style={{ width: 6, height: 6, borderRadius: '50%', background: m.enabled ? '#8b5cf6' : 'var(--text-muted)' }} />
                          {m.nombre}
                        </button>
                      ))}
                    </div>
                  </div>
                  )
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          TAB 4: INFRA (BASES DE DATOS Y API KEYS)
         ═══════════════════════════════════════════════════════════════ */}
      {activeTab === 'infra' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <FilterChip active={filterSuite === 'all'} accent="#636366" onClick={() => setFilter('all')}>
              Todas
            </FilterChip>
            {suites.map((s) => {
              const meta = SUITE_META[s.slug] ?? { accent: '#636366' }
              return (
                <FilterChip key={s.id} active={filterSuite === s.slug} accent={meta.accent} onClick={() => setFilter(filterSuite === s.slug ? 'all' : s.slug)}>
                  {s.nombre}
                </FilterChip>
              )
            })}
          </div>

          {/* Bases de datos */}
          <section>
            <SectionHeader icon={<Database size={14} strokeWidth={1.75} />} title="Bases de datos" count={filteredInfra.length} />
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              {filteredInfra.length === 0 ? (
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
                      {filteredInfra.map((c) => {
                        const dbName   = c.db_name ?? `erp_${c.slug}`
                        const connStr  = `mysql://erp_manager@leymaken_mysql:3307/${dbName}`
                        const meta     = SUITE_META[c.suite?.slug ?? ''] ?? { badge: 'badge-gray', accent: '#636366' }
                        const isCopied = copied === connStr
                        return (
                          <tr key={c.id} className="table-row">
                            <td style={{ padding: '11px 20px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-1)' }}>{c.nombre}</span>
                                {c.is_demo && <span className="badge badge-violet" style={{ fontSize: 9, padding: '1px 6px' }}>DEMO</span>}
                              </div>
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

          {/* API Keys */}
          <section>
            <SectionHeader icon={<Key size={14} strokeWidth={1.75} />} title="API Keys" count={filteredInfra.length} />
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              {filteredInfra.length === 0 ? (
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
                      {filteredInfra.map((c) => {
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
        </div>
      )}

      {/* Modal: API Keys */}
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
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: 14,
              width: '100%',
              maxWidth: 520,
              boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
            }}
          >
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

            {keysModal.newKey && (
              <div style={{ margin: '14px 20px 0', padding: '12px 14px', background: '#05966915', border: '1px solid #05966935', borderRadius: 10 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#34d399', marginBottom: 6 }}>
                  Key generada — copia ahora, no se mostrará de nuevo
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
                  {keysModal.keys.map((k) => (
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
      type="button"
      onClick={onClick}
      style={{
        padding: '5px 14px', borderRadius: 20,
        border: `1px solid ${active ? accent + '60' : 'var(--border)'}`,
        background: active ? accent + '15' : 'transparent',
        color: active ? accent : 'var(--text-2)',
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
