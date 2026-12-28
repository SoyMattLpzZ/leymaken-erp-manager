const KNOWN_SUITES = new Set([
  'commerce',
  'ecommerce',
  'construccion',
  'agrimensura',
  'prestamos',
  'gerencia',
  'booking',
])

/** Dominio donde están publicados los sistemas de los clientes. Cambiar solo cuando el nuevo tenga su DNS y su certificado. */
export const DOMINIO_BASE = 'leymaken.com'

type SuiteConDominio = { slug: string; pivot?: { dominio?: string | null; dominio_activo?: boolean | number } }

/** Dirección que corresponde sin contar el dominio propio. */
export function getDefaultHost(slug: string, suiteSlug?: string | null): string {
  if (suiteSlug && KNOWN_SUITES.has(suiteSlug)) {
    return `${suiteSlug}-${slug}.${DOMINIO_BASE}`
  }
  return `${slug}.${DOMINIO_BASE}`
}

/** `suites` son las del cliente: si la pedida tiene un dominio propio ya activo, manda ese. */
export function getPortalHost(slug: string, suiteSlug?: string | null, suites?: SuiteConDominio[] | null): string {
  const p = suites?.find((s) => s.slug === suiteSlug)?.pivot
  return (p?.dominio_activo && p.dominio) || getDefaultHost(slug, suiteSlug)
}

export function getPortalUrl(slug: string, suiteSlug?: string | null, suites?: SuiteConDominio[] | null): string {
  return `https://${getPortalHost(slug, suiteSlug, suites)}`
}
