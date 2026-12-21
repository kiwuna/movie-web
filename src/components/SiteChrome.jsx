import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { imageUrl, searchAll } from '../services/tmdb';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { WATCHLIST_KEY, useLocalArray } from '../services/library';

const links = [['/home', 'Home'], ['/movies', 'Movies'], ['/tv', 'TV Shows'], ['/history', 'History'], ['/watchlist', 'Watchlist'], ['/clips', 'Clips']];
const categories = [
  { label: ' Movies', items: [['Action', 28, 'movie'], ['Comedy', 35, 'movie'], ['Drama', 18, 'movie'], ['Horror', 27, 'movie'], ['Sci-Fi', 878, 'movie'], ['Romance', 10749, 'movie'], ['Thriller', 53, 'movie'], ['Animation', 16, 'movie'], ['Documentary', 99, 'movie'], ['Fantasy', 14, 'movie']] },
  { label: ' TV Shows', items: [['Action & Adventure', 10759, 'tv'], ['Comedy', 35, 'tv'], ['Drama', 18, 'tv'], ['Sci-Fi & Fantasy', 10765, 'tv'], ['Crime', 80, 'tv'], ['Mystery', 9648, 'tv'], ['Animation', 16, 'tv'], ['Documentary', 99, 'tv'], ['Reality', 10764, 'tv'], ['Kids', 10762, 'tv']] },
];
const ToastContext = createContext(() => {});

export function useToast() { return useContext(ToastContext); }

export function ToastProvider({ children }) {
  const [message, setMessage] = useState('');
  const timer = useRef();
  const toast = useCallback((next = 'Playback is not available yet.') => {
    setMessage(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(''), 2600);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return <ToastContext.Provider value={toast}>{children}<div className={`toast${message ? ' show' : ''}`} id="toast">{message}</div></ToastContext.Provider>;
}

export function SiteHeader() {
  const page = location.pathname.replace(/\.html$/, '') || '/home';
  const watchlist = useLocalArray(WATCHLIST_KEY);
  const [menuOpen, setMenuOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchWrap = useRef(null);
  const debounced = useDebouncedValue(query.trim());
  const useCoreIcon = localStorage.getItem('useCoreIcon') === 'true';
  const disableClips = localStorage.getItem('disableClips') === 'true';
  const disableCategories = localStorage.getItem('disableCategories') === 'true';

  useEffect(() => {
    let active = true;
    if (!debounced) { setResults([]); setSearchOpen(false); return undefined; }
    searchAll(debounced).then(data => {
      if (active) {
        setResults((data.results || []).filter(item => ['movie', 'tv'].includes(item.media_type)).slice(0, 8));
        setSearchOpen(true);
      }
    }).catch(() => { if (active) { setResults([]); setSearchOpen(true); } });
    return () => { active = false; };
  }, [debounced]);

  useEffect(() => {
    const onClick = event => {
      if (!searchWrap.current?.contains(event.target)) setSearchOpen(false);
      if (!event.target.closest('#nav-cat')) setCategoryOpen(false);
    };
    const onKey = event => {
      if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        event.preventDefault();
        searchWrap.current?.querySelector('input')?.focus();
      }
    };
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey); };
  }, []);

  const visibleLinks = disableClips ? links.filter(([href]) => href !== '/clips') : links;
  const movies = results.filter(item => item.media_type === 'movie');
  const shows = results.filter(item => item.media_type === 'tv');

  return <header className="site-header">
    <a className="brand" href="/home">{useCoreIcon ? <img src="/assets/Logos/zanora-logo.png" alt="ZANORA" className="brand-logo" /> : <span className="brand-accent">ZANORA</span>}</a>
    <a className={`nav-search${page === '/search' ? ' active' : ''}`} href="/search" aria-label="Search" title="Search"><SearchIcon /></a>
    <button className={`menu-button${menuOpen ? ' active' : ''}`} aria-label="Open menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(open => !open)}><span></span><span></span><span></span></button>
    <nav className={`nav-links${menuOpen ? ' open' : ''}`}>
      {visibleLinks.map(([href, label]) => <a key={href} href={href} className={page === href ? 'active' : ''}>{label}{href === '/watchlist' && <span className="nav-watchlist-badge" hidden={!watchlist.length} aria-label={`${watchlist.length} saved titles`}>{watchlist.length}</span>}</a>)}
      <a href="/search" className={`nav-link-mobile${page === '/search' ? ' active' : ''}`}>Search</a>
      <a href="/settings" className={`nav-link-mobile${page === '/settings' ? ' active' : ''}`}>Settings</a>
      {!disableCategories && <div className={`nav-cat${categoryOpen ? ' open' : ''}`} id="nav-cat">
        <button className="nav-cat-btn" aria-haspopup="true" aria-expanded={categoryOpen} onClick={() => setCategoryOpen(open => !open)}>Categories <span className="nav-cat-arrow">▾</span></button>
        <div className="nav-cat-dropdown">{categories.map(group => <div className="nav-cat-group" key={group.label}><span className="nav-cat-group-label">{group.label}</span><div className="nav-cat-items">{group.items.map(([name, id, type]) => <a className="nav-cat-item" key={`${type}-${id}`} href={`/${type === 'movie' ? 'movies' : 'tv'}?genre=${id}`}>{name}</a>)}</div></div>)}</div>
      </div>}
    </nav>
    <div className="nav-search-wrapper" ref={searchWrap}>
      <input type="search" id="nav-search-input" placeholder="Search..." autoComplete="off" value={query} onChange={event => setQuery(event.target.value)} onFocus={() => query.trim() && setSearchOpen(true)} onKeyDown={event => { if (event.key === 'Enter') { const term = query.trim(); location.href = term ? `/search?q=${encodeURIComponent(term)}` : '/search'; } }} />
      <button type="button" className="nav-search-clear" id="nav-search-clear" aria-label="Clear search" style={{ display: query ? 'flex' : 'none' }} onClick={() => { setQuery(''); setResults([]); setSearchOpen(false); searchWrap.current?.querySelector('input')?.focus(); }}><img src="/assets/cross-circle.svg" alt="Clear" className="nav-search-clear-icon" /></button>
      <div className={`nav-search-dropdown${searchOpen ? ' open' : ''}`} id="nav-search-dropdown">
        {searchOpen && !results.length ? <div className="nav-search-empty">{debounced ? 'No results found' : 'Search error'}</div> : <>
          {movies.length > 0 && <div className="nav-search-category"><div className="nav-search-cat-header"><span className="nav-search-cat-label">MOVIES</span><a className="nav-search-see-all" href={`/search?q=${encodeURIComponent(debounced)}`}>See all</a></div>{movies.map(item => <SearchResult key={`movie-${item.id}`} item={item} />)}</div>}
          {shows.length > 0 && <div className="nav-search-category"><span className="nav-search-cat-label">SHOWS</span>{shows.map(item => <SearchResult key={`tv-${item.id}`} item={item} />)}</div>}
        </>}
      </div>
    </div>
    <a className="nav-settings" href="/settings" aria-label="Settings" title="Settings"><SettingsIcon /></a>
  </header>;
}

function SearchResult({ item }) {
  const title = item.title || item.name || 'Untitled';
  const year = (item.release_date || item.first_air_date || '').slice(0, 4) || '—';
  return <a className="nav-search-result" href={`/details?id=${item.id}&type=${item.media_type}`}><img src={imageUrl(item.poster_path, 'w92')} alt={title} /><div className="nav-search-info"><span className="nav-search-title">{title}</span><span className="nav-search-meta">{year} · ★ {(item.vote_average || 0).toFixed(1)}</span></div></a>;
}

function SearchIcon() { return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>; }
function SettingsIcon() { return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0l.06.06a2 2 0 0 1-.33 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>; }

export function SiteFooter() {
  return <footer className="site-footer"><nav className="footer-links" aria-label="Browse"><a href="/home">Home</a><a href="/movies">Movies</a><a href="/tv">TV Shows</a><a href="/clips">Clips</a></nav><nav className="footer-links" aria-label="Legal and company"><a href="/legal/about">About</a><a href="/legal/privacy">Privacy Policy</a><a href="/legal/terms">Terms of Service</a><a href="/legal/copyright">Copyright Policy</a></nav><p className="footer-copy">© 2026 Zanora. All rights reserved.</p><p className="footer-attribution">This product uses the TMDB API but is not endorsed or certified by TMDB.</p></footer>;
}

export function AdblockNotice() {
  const enabled = localStorage.getItem('showAdblockNotice') !== 'false';
  const [visible, setVisible] = useState(enabled);
  const [fading, setFading] = useState(false);
  useEffect(() => {
    if (!enabled) return undefined;
    const fadeTimer = window.setTimeout(() => setFading(true), 3000);
    const hideTimer = window.setTimeout(() => setVisible(false), 3500);
    return () => { window.clearTimeout(fadeTimer); window.clearTimeout(hideTimer); };
  }, [enabled]);
  if (!visible) return null;
  return <div className={`adblock-notice-banner${fading ? ' fade-out' : ''}`}>For best experience, use an ad blocker like uBlock Origin</div>;
}

export function MediaCard({ item, type = item.media_type }) {
  const media = type === 'tv' ? 'tv' : 'movie';
  const title = item.title || item.name || 'Untitled';
  const year = (item.release_date || item.first_air_date || '').slice(0, 4) || '—';
  return <a className="media-card" href={`/details?id=${item.id}&type=${media}`}><img src={imageUrl(item.poster_path)} alt={`${title} poster`} loading="lazy" decoding="async" /><div className="card-overlay"><h3>{title}</h3><p>{year} <span className="rating">★ {(item.vote_average || 0).toFixed(1)}</span></p><span className="card-action">View details <ArrowIcon /></span></div></a>;
}

export function ArrowIcon() { return <svg className="arrow-icon" width="8" height="8" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path fillRule="evenodd" clipRule="evenodd" d="M12.2929 4.29289C12.6834 3.90237 13.3166 3.90237 13.7071 4.29289L20.7071 11.2929C21.0976 11.6834 21.0976 12.3166 20.7071 12.7071L13.7071 19.7071C13.3166 20.0976 12.6834 20.0976 12.2929 19.7071C11.9024 19.3166 11.9024 18.6834 12.2929 18.2929L17.5858 13H4C3.44772 13 3 12.5523 3 12C3 11.4477 3.44772 11 4 11H17.5858L12.2929 5.70711C11.9024 5.31658 11.9024 4.68342 12.2929 4.29289Z" fill="currentColor" /></svg>; }

export function CardSkeletons({ count = 6 }) { return <>{Array.from({ length: count }, (_, index) => <div className="media-card loading-card" key={index} />)}</>; }

export function ErrorState({ error }) {
  const offline = /no internet|could not reach|failed to fetch|network/i.test(error || '');
  return offline ? <div className="empty-state offline-state"><img src="/assets/wifi-message.gif" alt="No internet connection" className="offline-gif" /><p className="offline-label">No Internet Connection :(</p></div> : <div className="empty-state">{error}</div>;
}

export const CardRow = React.forwardRef(function CardRow({ id, items, type, loading = false, count = 10 }, ref) {
  return <div className="card-row" id={id} ref={ref}>{loading ? <CardSkeletons count={count} /> : items.map(item => <MediaCard key={`${item.media_type || type || 'movie'}-${item.id}`} item={item} type={type} />)}</div>;
});

export function RowHeading({ eyebrow, title, link, linkText = 'View all', historyIcon = false, rowRef }) {
  return <div className="section-heading"><div><p className="eyebrow">{eyebrow}</p><h2>{historyIcon && <img className="history-icon" src="/assets/history.svg" alt="History" />} {title}</h2></div>{(link || rowRef) && <div className="section-heading-actions">{link && <a href={link}>{linkText} <img className="arrow-icon" src="/assets/arrow-right.svg" alt="" /></a>}{rowRef && <div className="row-nav-btns"><button className="row-scroll-btn prev" aria-label="Scroll left" onClick={() => rowRef.current?.scrollBy({ left: -rowRef.current.clientWidth * .75, behavior: 'smooth' })}>‹</button><button className="row-scroll-btn next" aria-label="Scroll right" onClick={() => rowRef.current?.scrollBy({ left: rowRef.current.clientWidth * .75, behavior: 'smooth' })}>›</button></div>}</div>}</div>;
}
