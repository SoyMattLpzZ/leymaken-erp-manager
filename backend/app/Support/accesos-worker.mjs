// Entrada común a los sistemas por el dominio de cada cliente. No guarda nada: pasa cada petición a la dirección de siempre.
// Qué dominio va a qué sistema lo escribe el ERP Manager (pestaña Dominio) en el almacén ACCESOS:
//   gerencia.empresa.com -> { destino: 'gerencia-empresa.leymaken.com', enlaces: { 'commerce-empresa.leymaken.com': 'erp.empresa.com' } }
//   agentes.empresa.com  -> { destino: 'agents.smkgroup.com.do', api: 'agents-api.smkgroup.com.do', portal: 'empresa' }
// Con "portal", la página se abre en ese portal de Agentes y /api va a su servidor.

// Solo aquí se cambian direcciones dentro de la respuesta. En el resto no: podrían volver a guardarse (fotos, ajustes)
// y dejarían de funcionar si algún día se quita este dominio.
const CON_ENLACES = [/^\/api\/gerencia\/erp\/avisos$/]

const NUESTRO = /^[a-z0-9-]+\.(leymaken\.com|smkgroup\.com\.do)$/
const propio = (url, host) => { try { return new URL(url).host === host } catch { return false } }

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const host = url.host
    const acceso = await env.ACCESOS.get(host, { type: 'json', cacheTtl: 60 })
    const destino = acceso?.destino
    // Solo a sistemas nuestros, aunque alguien escribiera otra cosa en el almacén.
    const portal = acceso?.portal
    if (!destino || !NUESTRO.test(destino) || (portal && !(NUESTRO.test(acceso.api) && /^[a-z0-9-]+$/.test(portal)))) return new Response('No encontrado', { status: 404 })
    if (url.protocol === 'http:') { url.protocol = 'https:'; return Response.redirect(url.href, 301) }

    if (url.pathname === '/.well-known/erp-acceso') return Response.json({ destino: portal ? `${destino}/portal/${portal}` : destino }, { headers: { 'Cache-Control': 'no-store' } })

    url.host = portal && url.pathname.startsWith('/api/') ? acceso.api : destino
    const headers = new Headers(request.headers)
    // El sistema reconoce al negocio por la primera palabra de la dirección; aquí sería "gerencia" o "erp".
    if (!portal) headers.set('X-Tenant', destino.split('.')[0])
    // Solo se traduce el origen propio. El de otra web llega tal cual, para que el servidor lo trate como ajeno.
    if (headers.get('Origin') === `https://${host}`) headers.set('Origin', `https://${destino}`)
    if (propio(headers.get('Referer'), host)) headers.set('Referer', `https://${destino}/`)

    let res
    try {
      res = await fetch(new Request(url.href, {
        method: request.method, headers, redirect: 'manual',
        body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body, duplex: 'half',
      }))
    } catch {
      return new Response('El sistema no responde. Intenta de nuevo en un momento.', { status: 502, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
    }

    const salida = new Headers(res.headers)
    salida.set('X-Robots-Tag', 'noindex, nofollow')
    const ir = salida.get('Location')
    if (ir && propio(new URL(ir, url).href, destino)) { const u = new URL(ir, url); u.host = host; salida.set('Location', u.href) }

    if (portal && (salida.get('Content-Type') || '').includes('text/html')) {
      const html = (await res.text()).replace(/<head[^>]*>/i, (m) => `${m}<script>window.__PORTAL__={slug:${JSON.stringify(portal)}}</script>`)
      salida.delete('Content-Length'); salida.delete('Content-Encoding'); salida.delete('ETag'); salida.set('Cache-Control', 'no-cache')
      return new Response(request.method === 'HEAD' ? null : html, { status: res.status, headers: salida })
    }
    if (CON_ENLACES.some((r) => r.test(url.pathname)) && (salida.get('Content-Type') || '').includes('json')) {
      let texto = await res.text()
      for (const [viejo, nuevo] of Object.entries({ ...acceso.enlaces, [destino]: host })) texto = texto.replaceAll(viejo, nuevo)
      salida.delete('Content-Length'); salida.delete('Content-Encoding')
      return new Response(texto, { status: res.status, headers: salida })
    }
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: salida })
  },
}
