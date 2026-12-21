// Shared helpers for the SEO serverless endpoints (sitemap.xml, robots.txt).
// Files prefixed with "_" are not exposed as routes by Vercel.

const TMDB_BASE = 'https://api.themoviedb.org/3';
export const PRODUCTION_ORIGIN = 'https://zanora-movies.vercel.app';

export function requestOrigin(request) {
  // Production always uses the canonical production domain so preview or
  // alias hostnames can never leak into sitemap/robots URLs. Preview and
  // local deployments fall back to the host that served the request.
  if (process.env.VERCEL_ENV === 'production') return PRODUCTION_ORIGIN;
  const host = request.headers['x-forwarded-host'] || request.headers.host || 'localhost:3000';
  const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  const proto = request.headers['x-forwarded-proto'] || (isLocal ? 'http' : 'https');
  return `${proto}://${host}`;
}

export function xmlEscape(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function tmdbGet(path, params = {}) {
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (!token) throw new Error('TMDB_READ_ACCESS_TOKEN is not configured.');
  const query = new URLSearchParams({ language: 'en-US', ...params });
  const response = await fetch(`${TMDB_BASE}/${path}?${query}`, {
    headers: { Authorization: `Bearer ${token}`, accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`TMDB request failed (${response.status}).`);
  return response.json();
}
