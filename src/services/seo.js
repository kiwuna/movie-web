import { useEffect } from 'react';

export const SITE_NAME = 'Zanora';
export const DEFAULT_TITLE = 'Zanora — Movies & TV Shows';
export const DEFAULT_DESCRIPTION = 'Zanora helps you discover movies and TV shows worth watching. Browse trending, top-rated and popular titles, explore genres, and find your next favorite.';
export const DEFAULT_OG_IMAGE = '/assets/Logos/zanora-logo.png';
export const DEFAULT_ROBOTS = 'index, follow, max-image-preview:large, max-snippet:-1';

export function absoluteUrl(path) {
  if (/^https?:\/\//i.test(path)) return path;
  return new URL(path, window.location.origin).href;
}

export function cleanPath(pathname = window.location.pathname) {
  const clean = pathname.replace(/\.html$/, '').replace(/\/+$/, '');
  return clean || '/';
}

function upsertMeta(attr, key, content) {
  let element = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attr, key);
    document.head.appendChild(element);
  }
  if (content == null) element.remove();
  else element.setAttribute('content', content);
}

function upsertLink(rel, href) {
  let element = document.head.querySelector(`link[rel="${rel}"]`);
  if (href == null) { element?.remove(); return; }
  if (!element) {
    element = document.createElement('link');
    element.setAttribute('rel', rel);
    document.head.appendChild(element);
  }
  element.setAttribute('href', href);
}

function setJsonLd(data) {
  let element = document.getElementById('zanora-jsonld');
  if (data == null) { element?.remove(); return; }
  if (!element) {
    element = document.createElement('script');
    element.type = 'application/ld+json';
    element.id = 'zanora-jsonld';
    document.head.appendChild(element);
  }
  element.textContent = JSON.stringify(data);
}

function truncate(text, max) {
  const value = String(text || '').replace(/\s+/g, ' ').trim();
  if (value.length <= max) return value;
  return `${value.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
}

export function applySeo({ title, description, canonical, image, ogType = 'website', robots, jsonLd, twitterCard } = {}) {
  document.title = title || DEFAULT_TITLE;
  upsertMeta('name', 'description', description || DEFAULT_DESCRIPTION);
  upsertMeta('name', 'robots', robots || DEFAULT_ROBOTS);

  const pageCanonical = canonical ? absoluteUrl(canonical) : absoluteUrl(`${cleanPath(location.pathname)}${location.search}`);
  upsertLink('canonical', pageCanonical);

  const ogTitle = title || DEFAULT_TITLE;
  const ogDescription = description || DEFAULT_DESCRIPTION;
  upsertMeta('property', 'og:title', ogTitle);
  upsertMeta('property', 'og:description', ogDescription);
  upsertMeta('property', 'og:url', pageCanonical);
  upsertMeta('property', 'og:type', ogType);
  upsertMeta('property', 'og:site_name', SITE_NAME);
  upsertMeta('property', 'og:image', image ? absoluteUrl(image) : absoluteUrl(DEFAULT_OG_IMAGE));

  upsertMeta('name', 'twitter:card', twitterCard || (image ? 'summary_large_image' : 'summary'));
  upsertMeta('name', 'twitter:title', ogTitle);
  upsertMeta('name', 'twitter:description', ogDescription);
  upsertMeta('name', 'twitter:image', image ? absoluteUrl(image) : absoluteUrl(DEFAULT_OG_IMAGE));

  setJsonLd(jsonLd ?? null);
}

export function resetSeo() {
  applySeo({});
}

export function injectSiteSchema() {
  if (document.getElementById('zanora-site-schema')) return;
  const data = [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: SITE_NAME,
      url: absoluteUrl('/home'),
      logo: absoluteUrl(DEFAULT_OG_IMAGE),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      url: absoluteUrl('/home'),
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${absoluteUrl('/search')}?q={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    },
  ];
  const element = document.createElement('script');
  element.type = 'application/ld+json';
  element.id = 'zanora-site-schema';
  element.textContent = JSON.stringify(data);
  document.head.appendChild(element);
}

export function useSeo(config) {
  const serialized = JSON.stringify(config);
  useEffect(() => {
    applySeo(JSON.parse(serialized));
    return () => resetSeo();
  }, [serialized]);
}

export function truncateDescription(text, max = 155) {
  return truncate(text, max);
}
