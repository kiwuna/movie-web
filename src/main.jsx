import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../css/style.css';
import '../css/thinking.css';
import '../css/watch.css';
import './runtime.css';
import HomePage from './pages/HomePage';
import { CatalogPage, HistoryPage, SearchPage, WatchlistPage } from './pages/CollectionPages';
import SettingsPage from './pages/SettingsPage';
import DetailsPage from './pages/DetailsPage';
import ActorPage from './pages/ActorPage';
import ClipsPage from './pages/ClipsPage';
import LegalPage from './pages/LegalPage';
import { AdblockNotice, SiteFooter, SiteHeader, ToastProvider } from './components/SiteChrome';

const routes = new Set(['/', '/index', '/home', '/movies', '/tv', '/search', '/history', '/watchlist', '/clips', '/details', '/watch', '/actor', '/fhorts', '/settings', '/compact', '/legal/about', '/legal/privacy', '/legal/terms', '/legal/copyright']);

function pageFor(pathname) {
  const cleanPath = pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
  return { path: routes.has(cleanPath) ? cleanPath : '/' };
}

function MigratedPage({ path }) {
  if (path === '/' || path === '/index' || path === '/home') return <HomePage />;
  if (path === '/movies') return <CatalogPage type="movie" />;
  if (path === '/tv') return <CatalogPage type="tv" />;
  if (path === '/search') return <SearchPage />;
  if (path === '/history') return <HistoryPage />;
  if (path === '/watchlist') return <WatchlistPage />;
  if (path === '/settings') return <SettingsPage />;
  if (path === '/details') return <DetailsPage />;
  if (path === '/actor') return <ActorPage />;
  if (path === '/clips' || path === '/fhorts') return <ClipsPage />;
  if (path.startsWith('/legal/')) return <LegalPage path={path} />;
  if (path === '/compact') return <HomePage compact />;
  return null;
}

function App() {
  const { path } = pageFor(location.pathname);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    document.documentElement.dataset.theme = savedTheme === 'dark' ? 'oled' : savedTheme || 'oled';
    const accent = localStorage.getItem('accentColor');
    if (accent) document.documentElement.style.setProperty('--accent', accent);
    document.documentElement.classList.toggle('accent-brand', localStorage.getItem('accentBrand') === 'true');
    document.documentElement.classList.toggle('accent-nav', localStorage.getItem('accentNav') === 'true');
    if (localStorage.getItem('compactMode') === 'true' && ['/', '/index', '/home'].includes(path)) location.replace('/compact');
    if (localStorage.getItem('compactMode') !== 'true' && path === '/compact') location.replace('/home');
    if (path === '/watch') location.replace(`/details${location.search}${location.hash}`);
    const onPageShow = event => { if (event.persisted) setLeaving(false); };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
    const titles = { '/movies': 'Movies — Zanora', '/tv': 'TV Shows — Zanora', '/search': 'Search — Zanora', '/history': 'History — Zanora', '/watchlist': 'Watchlist — Zanora', '/settings': 'Settings — Zanora', '/actor': 'Actor — Zanora', '/clips': 'Clips — Zanora', '/fhorts': 'Clips — Zanora', '/compact': 'Zanora — Compact', '/': 'Zanora — Movies, Tv Shows', '/home': 'Zanora — Movies, Tv Shows' };
    if (titles[path]) document.title = titles[path];
  }, [path]);

  const handleNavigation = event => {
    const link = event.target.closest('a[href]');
    if (!link || event.ctrlKey || event.metaKey || link.target || link.href === location.href || !link.href.startsWith(location.origin)) return;
    event.preventDefault();
    setLeaving(true);
    window.setTimeout(() => { location.href = link.href; }, 180);
  };

  const isHome = ['/', '/index', '/home', '/compact'].includes(path);
  return <div className={`app${path === '/clips' || path === '/fhorts' ? ' fhorts-page' : ''}${leaving ? ' page-leaving' : ''}`} onClick={handleNavigation}><ToastProvider>{isHome && <AdblockNotice />}<SiteHeader /><MigratedPage path={path} /><SiteFooter /></ToastProvider></div>;
}

createRoot(document.getElementById('root')).render(<App />);
