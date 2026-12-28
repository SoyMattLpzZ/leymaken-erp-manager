import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, Copy, ExternalLink, Link2, Loader2, Unlink } from 'lucide-react'
import api from '@/api/client'
import type { Cliente } from '@/types'
import { getDefaultHost, getPortalUrl } from '@/utils/portal'

type SuiteCliente = NonNullable<Cliente['suites']>[number]
interface Zona { id: string; name: string }
interface Dominios {
  aviso: string | null
  zonas: Zona[]
  sugerida: string | null
  sistemas: { suite_id: number; dominio: string | null; activo: boolean; propio: boolean }[]
}

const NOMBRE: Record<string, string> = { commerce: 'erp', ecommerce: 'erp', construccion: 'obras' }
const mensaje = (e: unknown, otro: string) => (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? otro
const girar = { animation: 'spin 1s linear infinite' }

function Sistema({ cliente, suite, datos, onCambio }: {
  cliente: Cliente; suite: SuiteCliente; datos: Dominios; onCambio: (c: Cliente) => void
}) {
  const dominio = suite.pivot?.dominio ?? null
  const activo = Boolean(suite.pivot?.dominio_activo)
  const propio = datos.sistemas.find((s) => s.suite_id === suite.id)?.propio ?? false
  const [sub, setSub] = useState(NOMBRE[suite.slug] ?? suite.slug)
  const [zona, setZona] = useState(datos.sugerida ?? datos.zonas[0]?.id ?? '')
  const [aMano, setAMano] = useState(false)
  const [host, setHost] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lento, setLento] = useState(false)
  const ruta = `/clientes/${cliente.id}/suites/${suite.id}/dominio`
  const id = `dominio-${suite.id}`
  const base = getDefaultHost(cliente.slug, suite.slug)
  const puede = datos.zonas.length > 0

  async function hacer(pedir: () => Promise<{ data: Cliente }>, siFalla: string) {
    setOcupado(true); setError(null)
    try { onCambio((await pedir()).data) } catch (e) { setError(mensaje(e, siFalla)) } finally { setOcupado(false) }
  }

  // Mientras Cloudflare prepara el certificado se pregunta cada 6 segundos; se activa solo.
  useEffect(() => {
    if (!dominio || activo) return
    let vivo = true, t = 0, n = 0
    const mirar = async () => {
      try {
        const { data } = await api.post<Cliente>(`${ruta}/comprobar`)
        if (!vivo) return
        if (data.suites?.find((s) => s.id === suite.id)?.pivot?.dominio_activo) { onCambio(data); return }
      } catch { /* se vuelve a intentar */ }
      if (!vivo) return
      if (++n === 50) setLento(true)
      t = window.setTimeout(mirar, 6000)
    }
    t = window.setTimeout(mirar, 1500)
    return () => { vivo = false; window.clearTimeout(t) }
  }, [dominio, activo, ruta, suite.id, onCambio])

  function desconectar() {
    if (!window.confirm(`¿Desconectar ${dominio}? Quien lo use tendrá que entrar por ${base}.`)) return
    void hacer(() => api.delete<Cliente>(ruta), 'No se pudo desconectar. Intenta de nuevo.')
  }

  return (
    <section className="card" aria-label={suite.nombre} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <h2 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-1)', margin: 0 }}>{suite.nombre}</h2>
        {dominio && <span className={`badge ${activo ? 'badge-green' : 'badge-amber'}`}>{activo ? 'Conectado' : 'Preparando'}</span>}
      </div>

      {dominio ? (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ flex: '1 1 220px', fontSize: 15, fontWeight: 600, color: 'var(--text-1)', overflowWrap: 'anywhere' }}>{dominio}</span>
            {activo && (
              <>
                <button type="button" className="btn-ghost" onClick={() => void navigator.clipboard.writeText(`https://${dominio}`)}><Copy size={11} /> Copiar</button>
                <a className="btn-ghost" href={getPortalUrl(cliente.slug, suite.slug, cliente.suites)} target="_blank" rel="noreferrer"><ExternalLink size={11} /> Abrir</a>
              </>
            )}
            <button type="button" className="btn-ghost" onClick={desconectar} disabled={ocupado} style={{ color: '#f87171' }}>
              {ocupado ? <Loader2 size={11} style={girar} /> : <Unlink size={11} />} {activo ? 'Desconectar' : 'Cancelar'}
            </button>
          </div>
          <div role="status" style={{ fontSize: 12, color: 'var(--text-3)' }}>
            {!activo && (lento
              ? 'Está tardando más de lo normal. Puedes cerrar esta página: se activa al volver a entrar. Si sigue igual, revisa el dominio en Cloudflare.'
              : <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Loader2 size={12} style={girar} /> Cloudflare está preparando el certificado. Suele tardar unos minutos; se activa solo.</span>)}
            {activo && !propio && !datos.aviso && 'Configurado a mano en Cloudflare: al desconectarlo aquí, allí sigue existiendo.'}
          </div>
        </>
      ) : (
        <>
          <div style={{ fontSize: 12, color: 'var(--text-3)' }}>Ahora abre en {base}</div>
          {puede && !aMano ? (
            <form onSubmit={(e) => { e.preventDefault(); void hacer(() => api.post<Cliente>(`${ruta}/conectar`, { zona, sub }), 'No se pudo conectar. Intenta de nuevo.') }}
              style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <input id={id} aria-label={`Nombre para ${suite.nombre}`} className="input" style={{ flex: '1 1 110px', width: 'auto' }} value={sub} required disabled={ocupado}
                autoComplete="off" spellCheck={false} autoCapitalize="none" onChange={(e) => { setSub(e.target.value); setError(null) }} />
              <span style={{ color: 'var(--text-3)' }}>.</span>
              <select aria-label="Dominio del cliente" className="input" style={{ flex: '2 1 180px', width: 'auto' }} value={zona} disabled={ocupado} onChange={(e) => { setZona(e.target.value); setError(null) }}>
                {datos.zonas.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
              </select>
              <button type="submit" className="btn-primary" disabled={ocupado || !sub.trim() || !zona}>
                {ocupado ? <Loader2 size={13} style={girar} /> : <Link2 size={13} />} Conectar
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); void hacer(() => api.put<Cliente>(ruta, { dominio: host.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '') }), 'No se pudo guardar. Intenta de nuevo.') }}
              style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <input id={id} aria-label={`Dirección de ${suite.nombre}`} className="input" style={{ flex: '1 1 240px', width: 'auto' }} placeholder="gerencia.empresa.com" value={host} required disabled={ocupado}
                autoComplete="off" spellCheck={false} autoCapitalize="none" inputMode="url" onChange={(e) => { setHost(e.target.value); setError(null) }} />
              <button type="submit" className="btn-secondary" disabled={ocupado || !host.trim()}>{ocupado && <Loader2 size={13} style={girar} />} Guardar</button>
            </form>
          )}
          {puede && (
            <button type="button" onClick={() => { setAMano(!aMano); setError(null) }}
              style={{ alignSelf: 'flex-start', background: 'none', border: 'none', padding: '4px 0', fontSize: 12, color: 'var(--text-2)', textDecoration: 'underline', cursor: 'pointer' }}>
              {aMano ? 'Conectar desde aquí' : 'Ya lo configuré en Cloudflare'}
            </button>
          )}
        </>
      )}
      {error && <div role="alert" style={{ fontSize: 12, color: '#f87171' }}>{error}</div>}
    </section>
  )
}

/** Por dónde entra el cliente a cada sistema. La página pública va en la pestaña Website. */
export default function TabDominio({ cliente, onUpdated }: { cliente: Cliente; onUpdated: (c: Cliente) => void }) {
  const [datos, setDatos] = useState<Dominios | null>(null)
  const [error, setError] = useState<string | null>(null)

  const cargar = useCallback(async () => {
    setError(null)
    try { setDatos((await api.get<Dominios>(`/clientes/${cliente.id}/dominios`)).data) }
    catch (e) { setError(mensaje(e, 'No se pudieron cargar los dominios.')) }
  }, [cliente.id])
  useEffect(() => { void cargar() }, [cargar])

  const cambio = useCallback((c: Cliente) => { onUpdated(c); void cargar() }, [onUpdated, cargar])

  if (error) return (
    <div className="card" role="alert" style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--text-2)' }}>
      <span style={{ flex: 1 }}>{error}</span><button type="button" className="btn-secondary" onClick={() => void cargar()}>Reintentar</button>
    </div>
  )
  if (!datos) return <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><Loader2 size={20} style={{ ...girar, color: 'var(--text-3)' }} /></div>
  if (!cliente.suites?.length) return <div className="card" style={{ fontSize: 13, color: 'var(--text-2)' }}>Asigna primero un sistema a este cliente en la pestaña General.</div>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <p style={{ fontSize: 13, color: 'var(--text-2)', margin: 0 }}>
        Conecta el dominio del cliente para que entre a sus sistemas con su propia marca. La página pública se configura en Website.
      </p>
      {datos.aviso && (
        <div className="card" style={{ display: 'flex', gap: 8, fontSize: 12, color: 'var(--text-2)' }}>
          <AlertCircle size={14} style={{ color: '#f59e0b', flexShrink: 0, marginTop: 1 }} />
          <span>{datos.aviso} Mientras tanto puedes guardar una dirección que ya hayas configurado a mano.</span>
        </div>
      )}
      {cliente.suites.map((s) => <Sistema key={s.id} cliente={cliente} suite={s} datos={datos} onCambio={cambio} />)}
    </div>
  )
}
