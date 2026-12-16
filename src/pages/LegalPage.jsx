import React, { useEffect } from 'react';
import about from '../content/legal/about.html?raw';
import privacy from '../content/legal/privacy.html?raw';
import terms from '../content/legal/terms.html?raw';
import copyright from '../content/legal/copyright.html?raw';
import '../../legal/legal.css';

const content = { '/legal/about': ['About — Zanora', about], '/legal/privacy': ['Privacy Policy — Zanora', privacy], '/legal/terms': ['Terms of Service — Zanora', terms], '/legal/copyright': ['Copyright Policy — Zanora', copyright] };

export default function LegalPage({ path }) {
  const [title, markup] = content[path] || content['/legal/about'];
  useEffect(() => { document.title = title; }, [title]);
  return <main className="catalog-page legal-page" dangerouslySetInnerHTML={{ __html: markup }} />;
}
