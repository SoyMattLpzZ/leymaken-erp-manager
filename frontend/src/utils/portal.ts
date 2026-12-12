export function getPortalHost(slug: string, suiteSlug?: string | null): string {
  switch (suiteSlug) {
    case 'gerencia':
      return `gerencia-${slug}.leymaken.com`
    case 'commerce':
      return `${slug}.commerce.leymaken.com`
    case 'ecommerce':
      return `${slug}.web.leymaken.com`
    case 'construccion':
      return `${slug}.construction.leymaken.com`
    case 'agrimensura':
      return `${slug}.agrimensura.leymaken.com`
    case 'prestamos':
      return `${slug}.prestamos.leymaken.com`
    case 'booking':
      return `${slug}.tour.leymaken.com`
    default:
      return `${slug}.leymaken.com`
  }
}

export function getPortalUrl(slug: string, suiteSlug?: string | null): string {
  return `https://${getPortalHost(slug, suiteSlug)}`
}
