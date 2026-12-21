import React, { useEffect, useMemo, useState } from 'react';
import { discoverMovies, discoverTV, getMovieGenres, getTVGenres, searchAll, searchMovies, searchTV } from '../services/tmdb';
import { clearHistory, clearWatchlist, getHistory, getWatchlist, removeFromHistory, saveWatchlist, useLocalArray, HISTORY_KEY, WATCHLIST_KEY } from '../services/library';
import { CardSkeletons, ErrorState, MediaCard, useToast } from '../components/SiteChrome';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useSeo } from '../services/seo';

export function CatalogPage({ type }) {
  const isMovie = type === 'movie';
  const [genres, setGenres] = useState([]);
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState(new URLSearchParams(location.search).get('genre') || '');
  const [year, setYear] = useState(new URLSearchParams(location.search).get('year') || '');
  const [sort, setSort] = useState('popularity');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const debouncedQuery = useDebouncedValue(query.trim());
  const years = useMemo(() => { const result = []; for (let y = new Date().getFullYear(); y >= 1950; y--) result.push(y); return result; }, []);

  useEffect(() => {
    const controller = new AbortController();
    (isMovie ? getMovieGenres(controller.signal) : getTVGenres(controller.signal)).then(data => setGenres(data.genres || [])).catch(err => { if (err.name !== 'AbortError') setError(err.message); });
    return () => controller.abort();
  }, [isMovie]);

  useEffect(() => {
    const controller = new AbortController();
    setBusy(true); setError('');
    const sort_by = sort === 'rating' ? 'vote_average.desc' : sort === 'newest' ? (isMovie ? 'primary_release_date.desc' : 'first_air_date.desc') : 'popularity.desc';
    const filters = { sort_by, with_genres: genre, page };
    if (isMovie) filters.year = year; else filters.first_air_date_year = year;
    const request = debouncedQuery
      ? (isMovie ? searchMovies(debouncedQuery, { page }, controller.signal) : searchTV(debouncedQuery, { page }, controller.signal))
      : (isMovie ? discoverMovies(filters, controller.signal) : discoverTV(filters, controller.signal));
    request.then(data => {
      setItems(data.results || []);
      setTotalPages(Math.min(data.total_pages || 1, 500));
      setTotal(data.total_results || (data.results || []).length);
    }).catch(err => { if (err.name !== 'AbortError') setError(err.message); }).finally(() => setBusy(false));
    return () => controller.abort();
  }, [isMovie, genre, year, sort, page, debouncedQuery]);

  const pageNumbers = [...new Set([1, totalPages, page - 2, page - 1, page, page + 1, page + 2].filter(n => n >= 1 && n <= totalPages))].sort((a, b) => a - b);
  const setFilter = setter => event => { setter(event.target.value); setPage(1); };
  const genreName = genres.find(item => String(item.id) === String(genre))?.name || '';
  const catalogParams = new URLSearchParams();
  if (genre) catalogParams.set('genre', genre);
  if (year) catalogParams.set('year', year);
  const catalogQuery = catalogParams.toString();
  const basePath = isMovie ? '/movies' : '/tv';
  useSeo({
    title: genreName ? `${genreName} ${isMovie ? 'Movies' : 'TV Shows'} — Zanora` : `${isMovie ? 'Movies' : 'TV Shows'} — Zanora`,
    description: genreName
      ? `Browse ${genreName.toLowerCase()} ${isMovie ? 'movies' : 'TV shows'} on Zanora. Discover popular and top-rated titles, view details and start watching.`
      : `Browse ${isMovie ? 'movies' : 'TV shows'} on Zanora. Discover trending, popular and top-rated titles, filter by genre and year, and find what to watch next.`,
    canonical: `${basePath}${catalogQuery ? `?${catalogQuery}` : ''}`,
  });
  return <main className="catalog-page">
    <p className="eyebrow">The collection</p><h1>{isMovie ? 'Movies worth losing time to.' : 'Stories with room to unfold.'}</h1><p className="intro">{isMovie ? 'Discover real titles from TMDB.' : 'Find your next episode from TMDB.'}</p>
    <div className="filters"><input id="catalog-search" type="search" placeholder={isMovie ? 'Search movies' : 'Search TV shows'} value={query} onChange={setFilter(setQuery)} /><select id="genre-filter" value={genre} onChange={setFilter(setGenre)}><option value="">All genres</option>{genres.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select><select id="year-filter" value={year} onChange={setFilter(setYear)}><option value="">Any year</option>{years.map(y => <option value={y} key={y}>{y}</option>)}</select><select id="sort-filter" value={sort} onChange={setFilter(setSort)}><option value="popularity">Most popular</option><option value="rating">Highest rated</option><option value="newest">Newest first</option></select></div>
    <p className="result-count" id="result-count">{busy ? '' : error ? '' : `${total.toLocaleString()} ${isMovie ? 'movies' : 'shows'} found — page ${page} of ${totalPages}`}</p>
    {error ? <ErrorState error={error} /> : <div className="catalog-grid" id="catalog-grid">{busy ? <CardSkeletons count={20} /> : items.map(item => <MediaCard key={item.id} item={item} type={type} />)}</div>}
    {!busy && !error && !items.length && <div className="empty-state" id="empty-state">No {isMovie ? 'movies' : 'shows'} found.<br /><button className="text-button" id="clear-filters" onClick={() => { setQuery(''); setGenre(''); setYear(''); setPage(1); }}>Clear filters</button></div>}
    {!busy && !error && totalPages > 1 && <nav className="pagination" id="pagination"><button className="pg-btn pg-prev" disabled={page === 1} onClick={() => changePage(page - 1)}>‹ Prev</button>{pageNumbers.map((number, index) => <React.Fragment key={number}>{index > 0 && number - pageNumbers[index - 1] > 1 && <span className="pg-ellipsis">…</span>}<button className={`pg-btn${number === page ? ' pg-active' : ''}`} onClick={() => changePage(number)}>{number}</button></React.Fragment>)}<button className="pg-btn pg-next" disabled={page === totalPages} onClick={() => changePage(page + 1)}>Next ›</button></nav>}
  </main>;
  function changePage(next) { if (next < 1 || next > totalPages) return; setPage(next); window.scrollTo({ top: 0, behavior: 'smooth' }); }
}

export function SearchPage() {
  const [query, setQuery] = useState(new URLSearchParams(location.search).get('q') || '');
  const [term, setTerm] = useState(query);
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const debounced = useDebouncedValue(query, 350);
  useEffect(() => { setTerm(debounced.trim()); }, [debounced]);
  useSeo({
    title: 'Search — Zanora',
    description: 'Search movies and TV shows on Zanora by title, genre or keyword.',
    canonical: '/search',
    robots: 'noindex, follow',
  });
  useEffect(() => {
    if (!term) { setItems([]); setError(''); return undefined; }
    const controller = new AbortController(); setBusy(true);
    searchAll(term, {}, controller.signal).then(data => { setItems((data.results || []).filter(item => ['movie', 'tv'].includes(item.media_type))); setError(''); }).catch(err => { if (err.name !== 'AbortError') setError(err.message); }).finally(() => setBusy(false));
    return () => controller.abort();
  }, [term]);
  return <main className="catalog-page search-page"><p className="eyebrow">Search the archive</p><h1>What are you in the mood for?</h1><form className="search-large" id="search-form" onSubmit={event => { event.preventDefault(); setTerm(query.trim()); }}><input id="search-input" type="search" placeholder="Search movies and TV shows" value={query} onChange={event => setQuery(event.target.value)} /><button className="button primary">Search</button></form><p className="result-count" id="search-summary">{!term ? 'Start typing to browse Catalog.' : busy ? 'Searching...' : error ? '' : `${items.length} result${items.length === 1 ? '' : 's'} for “${term}”`}</p>{error ? <ErrorState error={error} /> : <div className="catalog-grid" id="search-results">{busy ? <CardSkeletons count={8} /> : items.map(item => <MediaCard key={`${item.media_type}-${item.id}`} item={item} />)}</div>}{term && !busy && !error && !items.length && <div className="empty-state" id="no-results">No results found. Try a different title or keyword.</div>}</main>;
}

export function HistoryPage() {
  const history = useLocalArray(HISTORY_KEY);
  const toast = useToast();
  useSeo({
    title: 'History — Zanora',
    description: 'Your recently watched movies and TV shows on Zanora.',
    canonical: '/history',
    robots: 'noindex, follow',
  });
  const clear = () => {
    if (!history.length) { toast('History is already empty'); return; }
    if (!window.confirm('Are you sure you want to clear your entire watch history? This cannot be undone.')) return;
    clearHistory(); toast('History cleared');
  };
  return <main className="catalog-page"><div className="page-header"><div><p className="eyebrow">Your watch history</p><h1>Recently watched.</h1><p className="intro">Your recently watched titles, saved locally.</p></div><button className="text-button" id="clear-history" onClick={clear}>Clear history</button></div><p className="result-count" id="result-count">{history.length ? `${history.length} movie${history.length !== 1 ? 's' : ''} in your history` : ''}</p><div className="catalog-grid" id="history-grid">{history.map(item => <HistoryCard item={item} key={item.id} onRemove={() => { removeFromHistory(item.id); toast('Removed from history'); }} />)}</div>{!history.length && <div className="empty-state" id="empty-state">No movies watched yet.<br /><a className="text-button" id="browse-movies" href="/movies">Browse movies</a></div>}</main>;
}

function HistoryCard({ item, onRemove }) {
  return <div className="history-card-wrapper" data-id={item.id}><button className="history-card-remove" onClick={onRemove} title="Remove from history">×</button><MediaCard item={item} type={item.media_type === 'tv' ? 'tv' : 'movie'} /></div>;
}

export function WatchlistPage() {
  const list = useLocalArray(WATCHLIST_KEY);
  const toast = useToast();
  useSeo({
    title: 'Watchlist — Zanora',
    description: 'Your saved movies and TV shows on Zanora.',
    canonical: '/watchlist',
    robots: 'noindex, follow',
  });
  const clear = () => {
    if (!list.length) { toast('Watchlist is already empty'); return; }
    if (!window.confirm('Are you sure you want to clear your watchlist? This cannot be undone.')) return;
    clearWatchlist(); toast('Watchlist cleared');
  };
  const remove = item => { saveWatchlist(list.filter(entry => !(entry.id === item.id && (entry.media_type || 'movie') === (item.media_type || 'movie')))); toast('Removed from watchlist'); };
  return <main className="catalog-page"><div className="page-header"><div><p className="eyebrow">Your watchlist</p><h1>Saved for later.</h1><p className="intro">Titles you want to watch, saved locally.</p></div><button className="text-button" id="clear-watchlist" onClick={clear}>Clear watchlist</button></div><p className="result-count" id="result-count">{list.length ? `${list.length} saved title${list.length === 1 ? '' : 's'}` : ''}</p><div className="catalog-grid" id="watchlist-grid">{list.map(item => <div className="history-card-wrapper" key={`${item.media_type}-${item.id}`}><button className="history-card-remove" onClick={() => remove(item)} title="Remove from watchlist">×</button><MediaCard item={item} type={item.media_type === 'tv' ? 'tv' : 'movie'} /></div>)}</div>{!list.length && <div className="empty-state" id="empty-state">Your watchlist is empty.<br /><a className="text-button" id="browse-movies" href="/movies">Browse movies</a></div>}</main>;
}

