// Request and response helpers shared by the API routes. Uses only Node core APIs,
// so the same handlers run on Vercel and in the local dev server.

// Only this profile can be rendered, so the endpoint cannot be used as an open proxy.
const ALLOWED_USERS = new Map([['syed-asadullah-nasir', 'Syed-Asadullah-Nasir']]);
export const DEFAULT_USER = 'Syed-Asadullah-Nasir';

/** Returns the canonical login for an allow-listed `?username=`, or null. */
export function resolveUser(req) {
  const requested = new URL(req.url, 'http://localhost').searchParams.get('username') ?? DEFAULT_USER;
  return ALLOWED_USERS.get(requested.trim().toLowerCase()) ?? null;
}

/** Ends non-GET/HEAD requests with 405. Returns true when the request was rejected. */
export function rejectMethod(req, res) {
  if (req.method === 'GET' || req.method === 'HEAD') return false;
  res.statusCode = 405;
  res.setHeader('Allow', 'GET, HEAD');
  res.end();
  return true;
}

export function sendText(res, status, text) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(text);
}

/** Sends an SVG with cache headers the GitHub image proxy honours. */
export function sendSvg(req, res, svg, { maxAge = 60, sMaxAge = 60 } = {}) {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('Cache-Control', `public, max-age=${maxAge}, s-maxage=${sMaxAge}, stale-while-revalidate=30`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
  res.end(req.method === 'HEAD' ? undefined : svg);
}
