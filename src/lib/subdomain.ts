const MAIN_DOMAIN = import.meta.env.VITE_DOMAIN || 'localhost:8080';
const PRODUCTION_DOMAIN = 'zentrosuite.com';

export function getSubdomain(): string | null {
  const hostname = window.location.hostname;
  
  // Local development: plain localhost or 127.0.0.1
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === 'lvh.me') {
    return null; // No subdomain on plain localhost/lvh.me
  }
  
  // Check for subdomain.localhost pattern (e.g., novus.localhost)
  if (hostname.endsWith('.localhost')) {
    const subdomain = hostname.replace('.localhost', '');
    return subdomain || null;
  }
  
  // Check for subdomain.lvh.me pattern (e.g., novus.lvh.me) - works without hosts file
  if (hostname.endsWith('.lvh.me')) {
    const subdomain = hostname.replace('.lvh.me', '');
    return subdomain || null;
  }
  
  // Production: subdomain.zentrosuite.com
  if (hostname.endsWith(`.${PRODUCTION_DOMAIN}`)) {
    const subdomain = hostname.replace(`.${PRODUCTION_DOMAIN}`, '');
    if (subdomain && subdomain !== 'www' && subdomain !== 'app') {
      return subdomain;
    }
  }
  
  // Check for any subdomain pattern (e.g., novus.example.com)
  const parts = hostname.split('.');
  if (parts.length > 2) {
    const subdomain = parts[0];
    if (subdomain !== 'www' && subdomain !== 'app') {
      return subdomain;
    }
  }
  
  return null;
}

export function buildSubdomainUrl(subdomain: string, path: string = '/'): string {
  const protocol = window.location.protocol;
  const port = window.location.port;
  const hostname = window.location.hostname;
  
  // Development mode - use lvh.me (works without hosts file configuration)
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === 'lvh.me' || hostname.endsWith('.lvh.me')) {
    const portSuffix = port ? `:${port}` : ':8080';
    return `${protocol}//${subdomain}.lvh.me${portSuffix}${path}`;
  }
  
  // Production mode
  return `${protocol}//${subdomain}.${PRODUCTION_DOMAIN}${path}`;
}

export function getMainDomainUrl(path: string = '/'): string {
  const protocol = window.location.protocol;
  const port = window.location.port;
  const hostname = window.location.hostname;
  
  // Dev: localhost, *.localhost, lvh.me, *.lvh.me all go back to localhost
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname.endsWith('.localhost') || hostname === 'lvh.me' || hostname.endsWith('.lvh.me')) {
    const portSuffix = port ? `:${port}` : ':8080';
    return `${protocol}//localhost${portSuffix}${path}`;
  }
  
  return `${protocol}//${PRODUCTION_DOMAIN}${path}`;
}

export function isMainDomain(): boolean {
  const hostname = window.location.hostname;
  return hostname === 'localhost' || 
         hostname === '127.0.0.1' || 
         hostname === PRODUCTION_DOMAIN ||
         hostname === `www.${PRODUCTION_DOMAIN}` ||
         hostname === `app.${PRODUCTION_DOMAIN}`;
}
