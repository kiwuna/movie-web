import React, { useCallback, useEffect, useRef, useState } from 'react';
import { getMovieGenres, getNowPlayingMovies, getPopularMovies, getPopularTV, getTopRatedMovies, getTrendingMovies, getUpcomingMovies, imageUrl } from '../services/tmdb';
import { HISTORY_KEY, useLocalArray } from '../services/library';
import { CardRow, CardSkeletons, ErrorState, MediaCard, RowHeading } from '../components/SiteChrome';
import ThinkingQuiz from '../components/ThinkingQuiz';
import { DEFAULT_DESCRIPTION, DEFAULT_TITLE, useSeo } from '../services/seo';

function ContentSection({ eyebrow, title, link, linkText, items, type, loading, count = 10, className = '' }) {
  const row = useRef(null);
  return <section className={`content-section ${className}`.trim()}><RowHeading eyebrow={eyebrow} title={title} link={link} linkText={linkText} rowRef={row} /><CardRow items={items} type={type} loading={loading} count={count} ref={row} /></section>;
}

function FeaturedSlider({ items }) {
  const [current, setCurrent] = useState(0);
  const timer = useRef(null);
  useEffect(() => {
    if (items.length < 2) return undefined;
    timer.current = window.setInterval(() => setCurrent(value => (value + 1) % items.length), 6000);
    return () => window.clearInterval(timer.current);
  }, [items.length]);
  const setSlide = index => {
    setCurrent((index + items.length) % items.length);
    window.clearInterval(timer.current);
    timer.current = window.setInterval(() => setCurrent(value => (value + 1) % items.length), 6000);
  };
  return <>
    <div className="hero-slider">{items.map((item, index) => {
      const title = item.title || item.name || 'Untitled';
      const year = (item.release_date || item.first_air_date || '').slice(0, 4) || '—';
      return <div className={`hero-slide${index === current ? ' active' : ''}`} style={{ backgroundImage: `url('${imageUrl(item.backdrop_path, 'w1280')}')` }} key={item.id}>
        <div className="hero-content"><p className="eyebrow">{index === 0 ? 'Featured premiere' : 'Trending spotlight'}</p><h1>{title}</h1><div className="meta"><span>{year}</span><span className="rating">★ {(item.vote_average || 0).toFixed(1)}</span></div><p className="hero-description">{(item.overview || 'Discover what everyone is talking about.').slice(0, 150)}{item.overview?.length > 150 ? '...' : ''}</p><div className="hero-actions"><a className="button primary" href={`/details?id=${item.id}&type=movie#watch`}><img src="/assets/Logos/play-button.png" alt="Play" className="btn-play-icon" /> Watch</a><a className="button secondary" href={`/details?id=${item.id}&type=movie`}>More info</a></div></div>
      </div>;
    })}</div>
    <div className="hero-nav"><button className="hero-arrow" aria-label="Previous featured movie" onClick={() => setSlide(current - 1)}>‹</button><div className="hero-dots">{items.map((item, index) => <button key={item.id} className={`hero-dot${index === current ? ' active' : ''}`} aria-label={`Slide ${index + 1}`} onClick={() => setSlide(index)} />)}</div><button className="hero-arrow" aria-label="Next featured movie" onClick={() => setSlide(current + 1)}>›</button></div>
  </>;
}

export default function HomePage({ compact = false }) {
  const history = useLocalArray(HISTORY_KEY);
  const [data, setData] = useState({});
  const [genres, setGenres] = useState([]);
  const [error, setError] = useState('');
  const [quizOpen, setQuizOpen] = useState(false);
  const closeQuiz = useCallback(() => setQuizOpen(false), []);
  const showHistory = localStorage.getItem('showHistoryOnHome') !== 'false';
  const compactMode = localStorage.getItem('compactMode') === 'true';
  useSeo({
    title: compact ? 'Zanora — Compact' : DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    canonical: '/home',
    robots: compact ? 'noindex, follow' : undefined,
  });

  useEffect(() => {
    if (compactMode && !compact) { location.replace('/compact'); return undefined; }
    if (!compactMode && compact) { location.replace('/home'); return undefined; }
    const controller = new AbortController();
    const signal = controller.signal;
    Promise.all([getTrendingMovies(signal), getTopRatedMovies({}, signal), getPopularTV({}, signal), getNowPlayingMovies(signal), getUpcomingMovies(signal), getPopularMovies({}, signal)])
      .then(([trending, top, tv, now, upcoming, popular]) => setData({ trending: trending.results || [], top: top.results || [], tv: tv.results || [], now: now.results || [], upcoming: upcoming.results || [], popular: popular.results || [] }))
      .catch(fetchError => { if (fetchError.name !== 'AbortError') setError(fetchError.message); });
    getMovieGenres(signal).then(result => setGenres(result.genres || [])).catch(() => {});
    return () => controller.abort();
  }, [compact, compactMode]);

  const extra = data.popular;
  if (compact) return <main className="compact-page"><SearchBlock compact history={history} /></main>;
  return <>
    <main>
      <section className="hero" id="hero">{error ? <ErrorState error={error} /> : data.trending ? <FeaturedSlider items={data.trending.slice(0, 5)} /> : <div className="hero-slider" />}</section>
      <HomeHistory history={showHistory ? history : []} />
      {error ? <section className="content-section"><ErrorState error={error} /></section> : null}
      <ContentSection eyebrow="Curated for tonight" title="Trending now" link="/movies" items={data.trending?.slice(0, 10) || []} loading={!data.trending} />
      <ContentSection eyebrow="Big screen favorites" title="Top movies" link="/movies" linkText="Explore movies" items={data.top?.slice(0, 10) || []} loading={!data.top} />
      <ContentSection eyebrow="Episodic escapes" title="Popular TV shows" link="/tv" linkText="Explore TV" items={data.tv?.slice(0, 10) || []} type="tv" loading={!data.tv} />
      <ContentSection eyebrow="In theaters" title="Now playing" items={data.now?.slice(0, 10) || []} loading={!data.now} />
      <ContentSection eyebrow="Plan ahead" title="Coming soon" items={data.upcoming?.slice(0, 10) || []} loading={!data.upcoming} />
      <section className="content-section genres-home"><div className="section-heading"><div><p className="eyebrow">Find your mood</p><h2>Browse by genre</h2></div></div><div className="genre-grid">{genres.map(genre => <GenreTile genre={genre} key={genre.id} />)}</div></section>
      <ContentSection eyebrow="More picks" title="Explore more" link="/movies" items={extra?.slice(0, 10) || []} loading={!extra} className="extra-section" />
      <section className="content-section"><div className="section-heading"><div><p className="eyebrow">Interactive Movie Finder</p><h2>What are you thinking?</h2></div></div><p className="intro">Not sure what to watch? Tell Zanora your mood, vibe, and chaotic energy in 11 quick questions — we'll choose the movie that fits.</p><button className="button primary open-wai-modal" onClick={() => setQuizOpen(true)}>Start The Quiz</button></section>
    </main>
    <ThinkingQuiz open={quizOpen} onClose={closeQuiz} />
    {compact && <div />}
  </>;
}

function HomeHistory({ history }) {
  const row = useRef(null);
  return <section className="content-section" id="continue-section" hidden={!history.length}><RowHeading eyebrow="Pick up where you left off" title="Continue watching" historyIcon link="/history" rowRef={row} /><CardRow items={history.slice(0, 10)} ref={row} /></section>;
}

function SearchBlock({ compact, history }) {
  const [query, setQuery] = useState(new URLSearchParams(location.search).get('q') || '');
  const [term, setTerm] = useState(query);
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { const timer = window.setTimeout(() => setTerm(query.trim()), 350); return () => window.clearTimeout(timer); }, [query]);
  useEffect(() => {
    if (!term) { setItems([]); setBusy(false); setError(''); return undefined; }
    const controller = new AbortController(); setBusy(true);
    searchAll(term, {}, controller.signal).then(data => { setItems((data.results || []).filter(item => ['movie', 'tv'].includes(item.media_type))); setError(''); }).catch(fetchError => { if (fetchError.name !== 'AbortError') setError(fetchError.message); }).finally(() => setBusy(false));
    return () => controller.abort();
  }, [term]);
  return <>
    {!compact && <><p className="eyebrow">Search the archive</p><h1>Find your next favorite.</h1></>}
    <form className={`search-large${compact ? ' compact-search' : ''}`} onSubmit={event => { event.preventDefault(); setTerm(query.trim()); }}>
      {compact && <div className="compact-search-field"><input id="search-input" type="search" placeholder="Search movies and TV shows" autoComplete="off" autoFocus value={query} onChange={event => setQuery(event.target.value)} /><button type="button" className="nav-search-clear compact-search-clear" id="search-clear" aria-label="Clear search" style={{ display: query ? 'flex' : 'none' }} onClick={() => { setQuery(''); setTerm(''); }}><img src="/assets/cross-circle.svg" alt="Clear" className="nav-search-clear-icon" /></button></div>}
      {!compact && <input id="search-input" type="search" placeholder="Search movies, shows, genres..." autoComplete="off" value={query} onChange={event => setQuery(event.target.value)} />}
      <button className="button primary">Search</button>
    </form>
    <p className="result-count" id="search-summary">{!term ? (compact ? '' : 'Start typing to browse the catalog.') : busy ? 'Searching...' : error ? '' : `${items.length} result${items.length === 1 ? '' : 's'} for “${term}”`}</p>
    {error ? <ErrorState error={error} /> : <div className="catalog-grid" id="search-results">{busy ? <CardSkeletons count={8} /> : items.map(item => <MediaCard key={`${item.media_type}-${item.id}`} item={item} />)}</div>}
    {term && !busy && !error && !items.length && <div className="empty-state" id="no-results">No results found. Try a different title or keyword.</div>}
    {compact && <HomeHistory history={localStorage.getItem('showHistoryOnHome') !== 'false' ? history : []} />}
  </>;
}

function GenreTile({ genre }) {
  const frame = useRef(0);
  const onMove = event => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left, y = event.clientY - rect.top;
    const rotateX = -((y / rect.height) * 2 - 1) * 8, rotateY = ((x / rect.width) * 2 - 1) * 8;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const element = event.currentTarget;
      element.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(1.05, 1.05, 1.05)`;
      element.style.boxShadow = `${rotateY * -2}px ${rotateX * 2 + 20}px 40px rgba(0, 0, 0, 0.8), 0 0 25px rgba(185, 232, 234, 0.15), 0 0 0 1px rgba(185, 232, 234, 0.4)`;
      element.style.setProperty('--shine-x', `${Math.max(0, Math.min(100, x / rect.width * 100)).toFixed(1)}%`);
      element.style.setProperty('--shine-y', `${Math.max(0, Math.min(100, y / rect.height * 100)).toFixed(1)}%`);
    });
  };
  const onLeave = event => { cancelAnimationFrame(frame.current); event.currentTarget.style.transition = 'transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.5s ease'; event.currentTarget.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)'; event.currentTarget.style.boxShadow = '0 8px 20px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.05)'; };
  return <a className="genre" href={`/movies?genre=${genre.id}`} onMouseMove={onMove} onMouseEnter={event => { event.currentTarget.style.transition = 'transform 0.12s ease-out, box-shadow 0.3s ease'; }} onMouseLeave={onLeave}>{genre.name}</a>;
}
