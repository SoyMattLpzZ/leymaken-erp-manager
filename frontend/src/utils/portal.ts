const KNOWN_SUITES = new Set([
  'commerce',
  'ecommerce',
  'construccion',
  'agrimensura',
  'prestamos',
  'gerencia',
  'booking',
])

export function getPortalHost(slug: string, suiteSlug?: string | null): string {
  if (suiteSlug && KNOWN_SUITES.has(suiteSlug)) {
    return `${suiteSlug}-${slug}.leymaken.com`
  }
  return `${slug}.leymaken.com`
}

export function getPortalUrl(slug: string, suiteSlug?: string | null): string {
  return `https://${getPortalHost(slug, suiteSlug)}`
}
