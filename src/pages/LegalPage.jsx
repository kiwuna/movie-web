import React from 'react';
import about from '../content/legal/about.html?raw';
import privacy from '../content/legal/privacy.html?raw';
import terms from '../content/legal/terms.html?raw';
import copyright from '../content/legal/copyright.html?raw';
import '../../legal/legal.css';
import { useSeo } from '../services/seo';

const content = {
  '/legal/about': {
    title: 'About — Zanora',
    description: 'Learn about Zanora, a movie and TV discovery website powered by TMDB.',
    markup: about,
  },
  '/legal/privacy': {
    title: 'Privacy Policy — Zanora',
    description: 'How Zanora handles your data and privacy.',
    markup: privacy,
  },
  '/legal/terms': {
    title: 'Terms of Service — Zanora',
    description: 'The terms that govern your use of Zanora.',
    markup: terms,
  },
  '/legal/copyright': {
    title: 'Copyright Policy — Zanora',
    description: 'Zanora copyright policy and takedown information.',
    markup: copyright,
  },
};

export default function LegalPage({ path }) {
  const entry = content[path] || content['/legal/about'];
  useSeo({
    title: entry.title,
    description: entry.description,
    canonical: path,
  });
  return <main className="catalog-page legal-page" dangerouslySetInnerHTML={{ __html: entry.markup }} />;
}
