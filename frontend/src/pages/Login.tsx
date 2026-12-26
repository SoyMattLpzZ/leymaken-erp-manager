import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'

const FEATURES = [
  'Gestión centralizada de clientes y tenants',
  'Activación de suites y módulos en tiempo real',
  'Control de subdominios y bases de datos',
  'Integración nativa con Agentes WhatsApp',
  'Métricas operativas y monitoreo continuo',
]

export default function Login() {
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [error, setError]       = useState('')
  const { login, loading }      = useAuthStore()
  const navigate                = useNavigate()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      await login(email, password)
      navigate('/dashboard')
    } catch {
      setError('Credenciales incorrectas')
    }
  }

  return (
    <div style={{ display: 'flex', height: '100vh', fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif' }}>

      {/* ── LEFT PANEL ─────────────────────────────────────────────────────── */}
      <div style={{
        flex: '0 0 58%', position: 'relative', overflow: 'hidden',
        background: 'radial-gradient(ellipse at 30% 40%, #1f4d1f 0%, #0d2d0d 55%, #061506 100%)',
        display: 'flex', flexDirection: 'column',
      }}>
        {/* Subtle texture overlay */}
        <div style={{
          position: 'absolute', inset: 0, opacity: 0.03,
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
        }} />

        <div style={{ position: 'relative', flex: 1, display: 'flex', flexDirection: 'column', padding: '2.5rem 3rem' }}>
          {/* Logo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 'auto' }}>
            <div style={{
              width: 32, height: 32, borderRadius: 8, background: '#22c55e',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontWeight: 900, fontSize: '0.85rem', color: '#fff',
            }}>SMK</div>
            <span style={{ fontWeight: 700, fontSize: '1.0625rem', color: '#fff', letterSpacing: '-0.01em' }}>SMK ERP</span>
          </div>

          {/* Center content */}
          <div style={{ marginTop: 'auto', marginBottom: 'auto', paddingTop: '3rem', paddingBottom: '2rem' }}>
            {/* Badge */}
            <div style={{
              display: 'inline-flex', alignItems: 'center',
              border: '1px solid rgba(34,197,94,0.4)', borderRadius: 20,
              padding: '4px 14px', marginBottom: '1.75rem',
            }}>
              <span style={{ fontSize: '0.6875rem', fontWeight: 700, color: '#86efac', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                ERP Manager
              </span>
            </div>

            <h1 style={{
              fontSize: 'clamp(1.75rem, 3vw, 2.5rem)', fontWeight: 800,
              color: '#fff', margin: '0 0 1rem', lineHeight: 1.15,
              letterSpacing: '-0.03em',
            }}>
              Centro de control ERP
            </h1>

            <p style={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.9375rem', lineHeight: 1.6, margin: '0 0 2rem', maxWidth: 380 }}>
              Gestiona clientes, suites, módulos y despliegues de tu ecosistema ERP desde un solo lugar.
            </p>

            {/* Feature list */}
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {FEATURES.map((f) => (
                <li key={f} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{
                    width: 20, height: 20, borderRadius: '50%',
                    background: 'rgba(34,197,94,0.2)', border: '1px solid rgba(34,197,94,0.4)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                  }}>
                    <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                      <path d="M1 4L3.5 6.5L9 1" stroke="#4ade80" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                  <span style={{ color: 'rgba(255,255,255,0.75)', fontSize: '0.875rem' }}>{f}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Footer */}
          <div style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.75rem', lineHeight: 1.5 }}>
            <strong style={{ color: 'rgba(255,255,255,0.4)' }}>Aviso de acceso restringido.</strong>{' '}
            Este sistema es de uso exclusivo del personal autorizado. El acceso no autorizado está estrictamente prohibido y puede tener consecuencias legales.
          </div>
        </div>
      </div>

      {/* ── RIGHT PANEL ────────────────────────────────────────────────────── */}
      <div style={{
        flex: 1, background: '#0a0d0a',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '2rem',
      }}>
        <div style={{ width: '100%', maxWidth: 380 }}>
          <h2 style={{ fontSize: '1.625rem', fontWeight: 700, color: '#fff', margin: '0 0 6px', letterSpacing: '-0.02em' }}>
            Iniciar sesión
          </h2>
          <p style={{ color: '#6b7280', fontSize: '0.875rem', margin: '0 0 1.75rem' }}>
            Ingresa tus credenciales para continuar
          </p>

          {error && (
            <div style={{
              background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)',
              borderRadius: 10, padding: '0.75rem 1rem', marginBottom: '1.25rem',
              color: '#f87171', fontSize: '0.875rem',
            }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: '#d1d5db', marginBottom: 7 }}>
                Correo electrónico
              </label>
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="usuario@empresa.com"
                style={{
                  width: '100%', padding: '0.75rem 1rem', borderRadius: 10, boxSizing: 'border-box',
                  background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
                  color: '#fff', fontSize: '0.9375rem', outline: 'none',
                  transition: 'border-color 0.15s, box-shadow 0.15s',
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(74,222,128,0.4)'
                  e.currentTarget.style.boxShadow = '0 0 0 3px rgba(74,222,128,0.08)'
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: '#d1d5db', marginBottom: 7 }}>
                Contraseña
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  style={{
                    width: '100%', padding: '0.75rem 2.75rem 0.75rem 1rem', borderRadius: 10, boxSizing: 'border-box',
                    background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
                    color: '#fff', fontSize: '0.9375rem', outline: 'none',
                    transition: 'border-color 0.15s, box-shadow 0.15s',
                  }}
                  onFocus={(e) => {
                    e.currentTarget.style.borderColor = 'rgba(74,222,128,0.4)'
                    e.currentTarget.style.boxShadow = '0 0 0 3px rgba(74,222,128,0.08)'
                  }}
                  onBlur={(e) => {
                    e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'
                    e.currentTarget.style.boxShadow = 'none'
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  style={{
                    position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280', display: 'flex', padding: 0,
                  }}
                >
                  {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%', padding: '0.8125rem', borderRadius: 10, border: 'none', marginTop: 4,
                background: loading ? '#374151' : '#22c55e',
                color: loading ? '#9ca3af' : '#fff',
                fontWeight: 700, fontSize: '0.9375rem', cursor: loading ? 'not-allowed' : 'pointer',
                transition: 'background 0.15s', letterSpacing: '-0.01em',
              }}
              onMouseEnter={(e) => { if (!loading) e.currentTarget.style.background = '#16a34a' }}
              onMouseLeave={(e) => { if (!loading) e.currentTarget.style.background = '#22c55e' }}
            >
              {loading ? 'Iniciando sesión…' : 'Ingresar'}
            </button>
          </form>
        </div>
      </div>

      {/* Mobile: hide left panel */}
      <style>{`
        @media (max-width: 768px) {
          div[style*="flex: 0 0 58%"] { display: none !important; }
        }
      `}</style>
    </div>
  )
}
