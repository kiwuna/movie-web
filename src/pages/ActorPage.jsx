import React, { useEffect, useMemo, useState } from 'react';
import { getPersonDetails, getPersonMovieCredits, getPersonTVCredits, imageUrl } from '../services/tmdb';
import { CardSkeletons, ErrorState, MediaCard } from '../components/SiteChrome';
import { truncateDescription, useSeo } from '../services/seo';

const dateOf = item => item?.release_date || item?.first_air_date || '';

export default function ActorPage() {
  const id = new URLSearchParams(location.search).get('id');
  const [person, setPerson] = useState(null);
  const [credits, setCredits] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('newest');
  useSeo({
    title: person ? `${person.name} — Filmography — Zanora` : 'Actor — Zanora',
    description: person
      ? truncateDescription(person.biography || `${person.name} filmography — movies and TV shows on Zanora.`)
      : 'Actor filmography on Zanora — movies and TV shows.',
    canonical: id ? `/actor?id=${encodeURIComponent(id)}` : '/actor',
    image: person?.profile_path ? imageUrl(person.profile_path, 'w632') : undefined,
    jsonLd: person ? [
      {
        '@context': 'https://schema.org',
        '@type': 'Person',
        name: person.name,
        ...(person.profile_path ? { image: imageUrl(person.profile_path, 'w632') } : {}),
        ...(person.biography ? { description: truncateDescription(person.biography, 500) } : {}),
        ...(person.birthday ? { birthDate: person.birthday } : {}),
        ...(person.place_of_birth ? { birthPlace: { '@type': 'Place', name: person.place_of_birth } } : {}),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${location.origin}/home` },
          { '@type': 'ListItem', position: 2, name: person.name },
        ],
      },
    ] : undefined,
  });

  useEffect(() => {
    if (!id) { setError('Choose an actor from a title page.'); setBusy(false); return undefined; }
    const controller = new AbortController();
    setBusy(true); setError('');
    Promise.all([
      getPersonDetails(id, controller.signal),
      getPersonMovieCredits(id, controller.signal),
      getPersonTVCredits(id, controller.signal),
    ]).then(([details, movies, shows]) => {
      setPerson(details);
      const seen = new Set();
      const merged = [
        ...(movies.cast || []).map(item => ({ ...item, media_type: 'movie' })),
        ...(shows.cast || []).map(item => ({ ...item, media_type: 'tv' })),
      ].filter(item => {
        const key = `${item.media_type}-${item.id}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      setCredits(merged);
    }).catch(fetchError => { if (fetchError.name !== 'AbortError') setError(fetchError.message); }).finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [id]);

  const items = useMemo(() => {
    const filtered = credits.filter(item => filter === 'all' || item.media_type === filter);
    return [...filtered].sort((a, b) => {
      if (sort === 'rating') return (b.vote_average || 0) - (a.vote_average || 0);
      const dateA = dateOf(a), dateB = dateOf(b);
      if (sort === 'oldest') return dateA.localeCompare(dateB);
      return dateB.localeCompare(dateA);
    });
  }, [credits, filter, sort]);

  if (busy) return <main className="catalog-page"><p className="eyebrow">Loading actor…</p><div className="catalog-grid"><CardSkeletons count={12} /></div></main>;
  if (error || !person) return <main className="catalog-page"><ErrorState error={error || 'Choose an actor from a title page.'} /></main>;

  const knownFor = person.known_for_department || 'Actor';
  const facts = [
    person.birthday && { label: 'Born', value: person.birthday },
    person.place_of_birth && { label: 'Place of birth', value: person.place_of_birth },
    person.deathday && { label: 'Died', value: person.deathday },
  ].filter(Boolean);

  return <main className="catalog-page actor-page">
    <section className="actor-hero">
      <img className="actor-photo" src={person.profile_path ? imageUrl(person.profile_path, 'w342') : 'https://placehold.co/342x513/161a23/a7abb6?text=No+Image'} alt={`${person.name} portrait`} />
      <div className="actor-info">
        <p className="eyebrow">{knownFor}</p>
        <h1>{person.name}</h1>
        {facts.length > 0 && <div className="facts actor-facts">{facts.map(fact => <div key={fact.label}><span className="fact-label">{fact.label}</span><span className="fact-value">{fact.value}</span></div>)}</div>}
        {person.biography && <p className="intro actor-bio">{person.biography}</p>}
      </div>
    </section>
    <p className="eyebrow">Filmography</p>
    <div className="filters actor-filters">
      <div className="actor-tabs">{[['all', 'All'], ['movie', 'Movies'], ['tv', 'TV shows']].map(([value, label]) => <button key={value} className={`actor-tab${filter === value ? ' active' : ''}`} onClick={() => setFilter(value)}>{label}</button>)}</div>
      <select id="actor-sort" value={sort} onChange={event => setSort(event.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="rating">Highest rated</option></select>
    </div>
    <p className="result-count">{items.length ? `${items.length} credit${items.length === 1 ? '' : 's'} — movies & shows` : ''}</p>
    {items.length ? <div className="catalog-grid" id="actor-grid">{items.map(item => <MediaCard key={`${item.media_type}-${item.id}`} item={item} type={item.media_type} />)}</div> : <div className="empty-state">No credits found for this actor.</div>}
  </main>;
}
