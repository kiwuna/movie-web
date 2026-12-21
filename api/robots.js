// Generates /robots.txt dynamically so the Sitemap directive always points at
// the domain actually serving the site. Served via a Vercel rewrite.
import { requestOrigin } from './_seo.js';

export default function handler(request, response) {
  const origin = requestOrigin(request);
  const body = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');

  response.setHeader('Content-Type', 'text/plain; charset=utf-8');
  response.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  response.status(200).end(body);
}
