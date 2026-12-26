const KNOWN_SUITES = new Set([
  'commerce',
  'ecommerce',
  'construccion',
  'agrimensura',
  'prestamos',
  'gerencia',
  'booking',
])

function getBaseDomain(): string {
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('leymaken.com')) {
    return 'leymaken.com'
  }
  return 'smkgroup.com.do'
}

export function getPortalHost(slug: string, suiteSlug?: string | null): string {
  const domain = getBaseDomain()
  if (suiteSlug && KNOWN_SUITES.has(suiteSlug)) {
    return `${suiteSlug}-${slug}.${domain}`
  }
  return `${slug}.${domain}`
}

export function getPortalUrl(slug: string, suiteSlug?: string | null): string {
  return `https://${getPortalHost(slug, suiteSlug)}`
}
