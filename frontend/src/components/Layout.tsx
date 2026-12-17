import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom'
import { LayoutGrid, Users, Monitor, Bell, Sun, Moon, Plus, Layers, LogOut, Menu, X, LifeBuoy } from 'lucide-react'
import { useRef, useState, useEffect } from 'react'
import { useAuthStore } from '@/stores/authStore'
import { useUIStore } from '@/stores/uiStore'
import ClienteModal from '@/components/ClienteModal'

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: Monitor },
  { to: '/clientes',  label: 'Clientes',  icon: Users },
  { to: '/suites',    label: 'Centro',    icon: LayoutGrid },
  { to: '/tickets',   label: 'Soporte',   icon: LifeBuoy },
]

interface Notif {
  id: number
  title: string
  desc: string
  time: string
  dot: boolean
}

export default function Layout() {
  const { user, logout }                                                         = useAuthStore()
  const { theme, toggleTheme, clienteModal, openClienteModal, closeClienteModal } = useUIStore()
  const navigate                                                                 = useNavigate()
  const { pathname }                                                             = useLocation()
  const [avatarOpen, setAvatarOpen]                                              = useState(false)
  const [bellOpen, setBellOpen]                                                  = useState(false)
  const [mobileNavOpen, setMobileNavOpen]                                        = useState(false)
  const [notifs, setNotifs]                                                      = useState<Notif[]>([])
  const avatarRef = useRef<HTMLDivElement>(null)
  const bellRef   = useRef<HTMLDivElement>(null)

  const removeNotif = (id: number) => setNotifs((ns) => ns.filter((n) => n.id !== id))
  const clearNotifs = () => setNotifs([])
  const hasUnread   = notifs.some((n) => n.dot)

  const handleLogout = async () => {
    setAvatarOpen(false)
    await logout()
    navigate('/login')
  }

  // Close mobile nav on route change
  useEffect(() => {
    setMobileNavOpen(false)
  }, [pathname])

  // Close dropdowns on outside click
  useEffect(() => {
    if (!avatarOpen) return
    const handler = (e: MouseEvent) => {
      if (avatarRef.current && !avatarRef.current.contains(e.target as Node)) {
        setAvatarOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [avatarOpen])

  useEffect(() => {
    if (!bellOpen) return
    const handler = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [bellOpen])

  const initials = user?.name
    ? user.name.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase()
    : 'M'

  const onClientes = pathname.startsWith('/clientes')
  const onSuites   = pathname.startsWith('/suites')

  const isDark = theme === 'dark'

  return (
    <div
      className={isDark ? 'la-bg-dark' : 'la-bg-light'}
      style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}
    >

      {/* Top bar — Agent Manager frosted glass style */}
      <header style={{
        minHeight: 56,
        borderBottom: '1px solid var(--border)',
        flexShrink: 0,
        position: 'sticky',
        top: 0,
        zIndex: 100,
        background: 'var(--header-bg)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
      }}>
        <div className="app-container" style={{ height: 56, display: 'flex', alignItems: 'center', gap: 0 }}>

          {/* Mobile menu toggle */}
          <div className="header-mobile-toggle" style={{ marginRight: 8 }}>
            <IconBtn
              onClick={() => setMobileNavOpen((o) => !o)}
              label={mobileNavOpen ? 'Cerrar menu' : 'Abrir menu'}
            >
              {mobileNavOpen ? <X size={15} strokeWidth={2} /> : <Menu size={15} strokeWidth={2} />}
            </IconBtn>
          </div>

          {/* Logo — Agent Manager 30x30 badge */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginRight: 20, flexShrink: 0 }}>
            <div style={{
              width: 30, height: 30, borderRadius: 8, flexShrink: 0,
              background: isDark ? '#22c55e' : '#1d1d1f',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: 'var(--shadow-sm)',
            }}>
              <LayoutGrid size={15} color="white" strokeWidth={2.2} />
            </div>
            <span style={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--text-1)', letterSpacing: '-0.3px', whiteSpace: 'nowrap' }}>
              ERP Manager
            </span>
          </div>

          {/* Desktop Segmented Nav — Agent Manager exact pill control */}
          <nav className="header-desktop-nav" aria-label="Navegacion principal">
            {NAV.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                style={({ isActive }) => ({
                  display: 'flex', alignItems: 'center', gap: 6,
                  padding: '0.3125rem 0.9rem', borderRadius: 8,
                  background: isActive ? 'var(--seg-active)' : 'transparent',
                  fontSize: '0.8125rem', fontWeight: isActive ? 600 : 400,
                  color: isActive ? 'var(--text-1)' : 'var(--text-2)',
                  boxShadow: isActive ? 'var(--shadow-sm)' : 'none',
                  textDecoration: 'none',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.15s ease',
                })}
              >
                <Icon size={13} strokeWidth={1.9} />
                {label}
              </NavLink>
            ))}
          </nav>

          <div style={{ flex: 1 }} />

          {/* Context CTA */}
          {onClientes && (
            <button
              className="btn-primary"
              onClick={openClienteModal}
              aria-label="Nueva empresa"
              style={{ marginRight: 8, padding: '6px 11px', fontSize: 12, whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              <Plus size={12} strokeWidth={2.5} />
              <span className="header-cta-text">Nueva empresa</span>
            </button>
          )}

          {onSuites && (
            <button
              className="btn-secondary"
              aria-label="Asignar suite"
              style={{ marginRight: 8, padding: '6px 11px', fontSize: 12, whiteSpace: 'nowrap', flexShrink: 0 }}
              onClick={() => navigate('/clientes')}
            >
              <Layers size={12} strokeWidth={1.75} />
              <span className="header-cta-text">Asignar suite</span>
            </button>
          )}

          {/* Theme toggle */}
          <IconBtn onClick={toggleTheme} label={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}>
            {theme === 'dark' ? <Sun size={14} strokeWidth={1.75} /> : <Moon size={14} strokeWidth={1.75} />}
          </IconBtn>

          {/* Notification bell */}
          <div ref={bellRef} style={{ position: 'relative', marginLeft: 4, flexShrink: 0 }}>
            <IconBtn onClick={() => setBellOpen((o) => !o)} label="Notificaciones">
              <Bell size={14} strokeWidth={1.75} />
            </IconBtn>
            {hasUnread && (
              <span style={{
                position: 'absolute', top: 5, right: 5,
                width: 6, height: 6, borderRadius: '50%',
                background: '#ff453a',
                border: '1.5px solid var(--app-bg)',
                pointerEvents: 'none',
              }} />
            )}

            {bellOpen && (
              <div style={{
                position: 'absolute', top: 'calc(100% + 8px)', right: 0,
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: 10,
                width: 'min(300px, calc(100vw - 24px))',
                boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
                overflow: 'hidden',
                zIndex: 200,
              }}>
                <div style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '10px 14px',
                  borderBottom: '1px solid var(--border)',
                }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-1)' }}>Notificaciones</span>
                  {notifs.length > 0 && (
                    <button
                      onClick={clearNotifs}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', fontSize: 11 }}
                    >
                      Limpiar todo
                    </button>
                  )}
                </div>
                <div style={{ padding: '6px 0' }}>
                  {notifs.length === 0 ? (
                    <div style={{ padding: '20px 14px', textAlign: 'center', color: 'var(--text-3)', fontSize: 12 }}>
                      Sin notificaciones
                    </div>
                  ) : notifs.map((n) => (
                    <NotifItem
                      key={n.id}
                      title={n.title}
                      desc={n.desc}
                      time={n.time}
                      dot={n.dot}
                      onRemove={() => removeNotif(n.id)}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Avatar dropdown */}
          <div ref={avatarRef} style={{ position: 'relative', marginLeft: 8, flexShrink: 0 }}>
            <button
              onClick={() => setAvatarOpen((o) => !o)}
              aria-label="Menu de cuenta"
              style={{
                width: 28, height: 28, borderRadius: '50%',
                background: 'linear-gradient(135deg,#059669,#047857)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                border: 'none', cursor: 'pointer',
                outline: avatarOpen ? '2px solid #059669' : 'none',
                outlineOffset: 2,
              }}
              title="Cuenta"
            >
              <span style={{ fontSize: 11, fontWeight: 700, color: 'white' }}>{initials}</span>
            </button>

            {avatarOpen && (
              <div style={{
                position: 'absolute', top: 'calc(100% + 8px)', right: 0,
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: 10,
                minWidth: 180,
                boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
                overflow: 'hidden',
                zIndex: 200,
              }}>
                <div style={{ padding: '10px 14px 8px', borderBottom: '1px solid var(--border)' }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-1)' }}>{user?.name ?? 'Admin'}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 1 }}>{user?.email ?? ''}</div>
                </div>
                <div style={{ padding: '4px 0' }}>
                  <DropItem icon={<LogOut size={13} strokeWidth={1.75} />} onClick={handleLogout} danger>
                    Salir
                  </DropItem>
                </div>
              </div>
            )}
          </div>

        </div>

        {/* Mobile Nav Drawer */}
        {mobileNavOpen && (
          <nav
            aria-label="Navegacion movil"
            style={{
              borderTop: '1px solid var(--border)',
              background: 'var(--surface)',
              padding: '8px 16px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            {NAV.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                style={({ isActive }) => ({
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '9px 12px', borderRadius: 8,
                  background: isActive ? 'var(--surface-2)' : 'transparent',
                  fontSize: 13, fontWeight: isActive ? 600 : 400,
                  color: isActive ? 'var(--text-1)' : 'var(--text-2)',
                  textDecoration: 'none',
                })}
              >
                <Icon size={14} strokeWidth={1.75} />
                {label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      {/* Page */}
      <main style={{ flex: 1, paddingTop: 28, paddingBottom: 40 }}>
        <div className="app-container">
          <Outlet />
        </div>
      </main>

      {/* Global modal */}
      <ClienteModal
        open={clienteModal}
        onClose={closeClienteModal}
        onCreated={() => { closeClienteModal(); navigate('/clientes') }}
      />
    </div>
  )
}

function IconBtn({ onClick, label, children }: {
  onClick?: () => void
  label?: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        width: 34, height: 34, borderRadius: 10, flexShrink: 0,
        background: 'var(--surface-2)',
        border: '1px solid var(--border-2)',
        cursor: 'pointer',
        color: 'var(--text-2)',
        transition: 'background 0.15s, color 0.15s, transform 0.12s',
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLButtonElement).style.background = 'var(--surface-2)'
        ;(e.currentTarget as HTMLButtonElement).style.color = 'var(--text-1)'
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLButtonElement).style.background = 'transparent'
        ;(e.currentTarget as HTMLButtonElement).style.color = 'var(--text-2)'
      }}
    >
      {children}
    </button>
  )
}

function DropItem({ icon, onClick, danger = false, children }: {
  icon: React.ReactNode
  onClick: () => void
  danger?: boolean
  children: React.ReactNode
}) {
  const [hovered, setHovered] = useState(false)
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: 9,
        width: '100%', padding: '7px 14px',
        background: hovered ? 'var(--surface-2)' : 'transparent',
        border: 'none', cursor: 'pointer',
        color: danger ? (hovered ? '#ff453a' : '#ff6b6b') : 'var(--text-2)',
        fontSize: 12, textAlign: 'left',
        transition: 'background 0.12s, color 0.12s',
      }}
    >
      {icon}
      {children}
    </button>
  )
}

function NotifItem({ title, desc, time, dot = false, onRemove }: {
  title: string
  desc: string
  time: string
  dot?: boolean
  onRemove: () => void
}) {
  const [hovered, setHovered] = useState(false)
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex', alignItems: 'flex-start', gap: 10,
        padding: '9px 14px',
        background: hovered ? 'var(--surface-2)' : 'transparent',
        cursor: 'default',
        transition: 'background 0.12s',
        position: 'relative',
      }}
    >
      <div style={{
        width: 7, height: 7, borderRadius: '50%', marginTop: 5, flexShrink: 0,
        background: dot ? '#059669' : 'transparent',
        border: dot ? 'none' : '1.5px solid var(--border)',
      }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12, fontWeight: dot ? 600 : 400, color: 'var(--text-1)', marginBottom: 2 }}>{title}</div>
        <div style={{ fontSize: 11, color: 'var(--text-3)', lineHeight: 1.4 }}>{desc}</div>
        <div style={{ fontSize: 10, color: 'var(--text-3)', marginTop: 3 }}>{time}</div>
      </div>
      {hovered && (
        <button
          type="button"
          aria-label="Eliminar notificacion"
          onClick={(e) => { e.stopPropagation(); onRemove() }}
          style={{
            position: 'absolute', top: 7, right: 10,
            background: 'var(--surface-2)',
            border: '1px solid var(--border)',
            borderRadius: 5,
            width: 18, height: 18,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer',
            color: 'var(--text-3)',
            fontSize: 11,
            lineHeight: 1,
          }}
          title="Eliminar"
        >
          x
        </button>
      )}
    </div>
  )
}
