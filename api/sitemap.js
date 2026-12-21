// Generates /sitemap.xml: static pages, genre catalog pages, movie/TV detail
// pages and actor pages sourced from TMDB. Served via a Vercel rewrite.
// In production all <loc> URLs use the canonical production domain; preview
// deployments use their own hostname (see requestOrigin in ./_seo.js).
import { requestOrigin, tmdbGet, xmlEscape } from './_seo.js';

// Public, indexable static routes only. User-specific pages (history,
// watchlist, settings, search results) are intentionally excluded.
const STATIC_PATHS = [
  '/home',
  '/movies',
  '/tv',
  '/clips',
  '/legal/about',
  '/legal/privacy',
  '/legal/terms',
  '/legal/copyright',
];

// [endpoint, media type, pages to fetch] — focused on titles likely to matter
// for search while staying well under sitemap size limits.
const TITLE_LISTS = [
  ['movie/popular', 'movie', 5],
  ['movie/top_rated', 'movie', 3],
  ['movie/now_playing', 'movie', 1],
  ['movie/upcoming', 'movie', 1],
  ['tv/popular', 'tv', 3],
  ['tv/top_rated', 'tv', 2],
];

// How many titles get a credits lookup for actor pages, and how many billed
// cast members are included per title. Keeps the function fast and the
// sitemap free of thin/duplicate actor URLs.
const CREDITS_TARGETS = 40;
const CAST_PER_TITLE = 3;
const CREDITS_CONCURRENCY = 10;

export default async function handler(request, response) {
  const origin = requestOrigin(request);
  const paths = [];
  const seen = new Set();
  const push = path => {
    if (seen.has(path)) return;
    seen.add(path);
    paths.push(path);
  };

  STATIC_PATHS.forEach(push);

  try {
    const [movieGenres, tvGenres] = await Promise.all([
      tmdbGet('genre/movie/list'),
      tmdbGet('genre/tv/list'),
    ]);
    (movieGenres.genres || []).forEach(genre => push(`/movies?genre=${genre.id}`));
    (tvGenres.genres || []).forEach(genre => push(`/tv?genre=${genre.id}`));
  } catch { /* genre pages are optional */ }

  const titles = [];
  for (const [endpoint, type, pages] of TITLE_LISTS) {
    for (let page = 1; page <= pages; page++) {
      try {
        const data = await tmdbGet(endpoint, { page });
        for (const item of data.results || []) {
          if (!item.id) continue;
          const path = `/details?id=${item.id}&type=${type}`;
          if (!seen.has(path)) {
            push(path);
            titles.push({ type, id: item.id });
          }
        }
      } catch { /* skip lists that fail so the sitemap still generates */ }
    }
  }

  // Actor pages have public, indexable URLs (/actor?id=...). Collect billed
  // cast from a bounded set of the most prominent titles.
  const targets = titles.slice(0, CREDITS_TARGETS);
  for (let index = 0; index < targets.length; index += CREDITS_CONCURRENCY) {
    const batch = targets.slice(index, index + CREDITS_CONCURRENCY);
    await Promise.all(batch.map(async target => {
      try {
        const credits = await tmdbGet(`${target.type}/${target.id}/credits`);
        (credits.cast || []).slice(0, CAST_PER_TITLE).forEach(person => {
          if (person.id) push(`/actor?id=${person.id}`);
        });
      } catch { /* skip titles whose credits are unavailable */ }
    }));
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    paths.map(path => `  <url><loc>${xmlEscape(`${origin}${path}`)}</loc></url>`).join('\n') +
    `\n</urlset>\n`;

  response.setHeader('Content-Type', 'application/xml; charset=utf-8');
  response.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  response.status(200).end(xml);
}
