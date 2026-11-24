const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4001';
const API_PREFIX = '/api/v1';

export function backendUrl(path: string, search = ''): string {
  return `${API_URL}${API_PREFIX}${path}${search}`;
}

export function backendRequestHeaders(accessToken: string, acceptLanguage: string | null): Headers {
  const headers = new Headers({ Authorization: `Bearer ${accessToken}` });
  if (acceptLanguage) {
    headers.set('Accept-Language', acceptLanguage);
  }
  return headers;
}

/**
 * The API limits logins per client address and only sees this server's, so the end user's address
 * travels in X-Forwarded-For. The API honours it only from proxies listed in its TRUST_PROXY.
 */
export function forwardClientAddress(incoming: Headers, outgoing: Headers): Headers {
  const forwardedFor = incoming.get('x-forwarded-for');
  if (forwardedFor) {
    outgoing.set('X-Forwarded-For', forwardedFor);
  }
  return outgoing;
}
