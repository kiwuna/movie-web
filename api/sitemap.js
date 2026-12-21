// Generates /sitemap.xml: static pages, genre catalog pages and movie/TV detail
// pages sourced from TMDB's popular/top-rated lists. Served via a Vercel rewrite
// so the <loc> URLs always match the domain that is actually serving the site.
import { requestOrigin, tmdbGet, xmlEscape } from './_seo.js';

const STATIC_PATHS = [
  ['/home', '1.0'],
  ['/movies', '0.9'],
  ['/tv', '0.9'],
  ['/clips', '0.6'],
  ['/legal/about', '0.3'],
  ['/legal/privacy', '0.3'],
  ['/legal/terms', '0.3'],
  ['/legal/copyright', '0.3'],
];

// [endpoint, media type, pages to fetch] — keeps the sitemap focused on titles
// likely to matter for search while staying well under sitemap size limits.
const TITLE_LISTS = [
  ['movie/popular', 'movie', 5],
  ['movie/top_rated', 'movie', 3],
  ['movie/now_playing', 'movie', 1],
  ['movie/upcoming', 'movie', 1],
  ['tv/popular', 'tv', 3],
  ['tv/top_rated', 'tv', 2],
];

export default async function handler(request, response) {
  const origin = requestOrigin(request);
  const urls = [];
  const push = (path, priority) => urls.push({ loc: `${origin}${path}`, priority });

  STATIC_PATHS.forEach(([path, priority]) => push(path, priority));

  try {
    const [movieGenres, tvGenres] = await Promise.all([
      tmdbGet('genre/movie/list'),
      tmdbGet('genre/tv/list'),
    ]);
    (movieGenres.genres || []).forEach(genre => push(`/movies?genre=${genre.id}`, '0.6'));
    (tvGenres.genres || []).forEach(genre => push(`/tv?genre=${genre.id}`, '0.6'));
  } catch { /* genre pages are optional */ }

  const seen = new Set();
  for (const [endpoint, type, pages] of TITLE_LISTS) {
    for (let page = 1; page <= pages; page++) {
      try {
        const data = await tmdbGet(endpoint, { page });
        for (const item of data.results || []) {
          const key = `${type}-${item.id}`;
          if (seen.has(key)) continue;
          seen.add(key);
          push(`/details?id=${item.id}&type=${type}`, '0.8');
        }
      } catch { /* skip lists that fail so the sitemap still generates */ }
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map(entry => `  <url><loc>${xmlEscape(entry.loc)}</loc><priority>${entry.priority}</priority></url>`).join('\n') +
    `\n</urlset>\n`;

  response.setHeader('Content-Type', 'application/xml; charset=utf-8');
  response.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  response.status(200).end(xml);
}
