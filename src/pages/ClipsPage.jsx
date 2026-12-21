import React, { useCallback, useEffect, useRef, useState } from 'react';
import '../../css/fhorts.css';
import { discoverMovies, getMovieDetails, getMovieGenres, imageUrl } from '../services/tmdb';
import { useSeo } from '../services/seo';

const preferredGenres = ['Romance', 'Comedy', 'Horror', 'Drama', 'Thriller', 'Action', 'Science Fiction', 'Animation'];
const titleOf = movie => movie.title || movie.name || 'Untitled';
const yearOf = movie => (movie.release_date || '').slice(0, 4) || '—';
const trailerOf = movie => {
  const videos = movie.videos?.results || [];
  return videos.find(video => video.site === 'YouTube' && video.type === 'Trailer' && video.official) || videos.find(video => video.site === 'YouTube' && video.type === 'Trailer');
};
const trailerUrl = (key, autoplay = true) => `https://www.youtube-nocookie.com/embed/${key}?autoplay=${autoplay ? 1 : 0}&mute=0&controls=0&disablekb=1&fs=0&iv_load_policy=3&modestbranding=1&playsinline=1&rel=0&start=${15 + Math.floor(Math.random() * 60)}&enablejsapi=1&cc_load_policy=0&hl=en&showinfo=0&cc=0&caption=false&captions=false`;

export default function ClipsPage() {
  const feed = useRef(null);
  const candidates = useRef([]);
  const seen = useRef(new Set());
  const page = useRef(1);
  const exhausted = useRef(false);
  const loading = useRef(false);
  const adding = useRef(false);
  const version = useRef(0);
  const genreId = useRef('');
  const countRef = useRef(0);
  const ensureRef = useRef(null);
  const [genres, setGenres] = useState([]);
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('Finding trailers…');
  const [genreOpen, setGenreOpen] = useState(false);
  const [preloadIndex, setPreloadIndex] = useState(-1);
  useSeo({
    title: 'Clips — Zanora',
    description: 'Watch movie trailers and clips on Zanora.',
    canonical: '/clips',
  });

  const fillCandidates = useCallback(async () => {
    if (loading.current || exhausted.current) return;
    loading.current = true;
    try {
      const data = await discoverMovies({ sort_by: 'popularity.desc', with_genres: genreId.current, 'vote_count.gte': 25, page: page.current });
      page.current += 1;
      const fresh = (data.results || []).filter(movie => !seen.current.has(movie.id));
      for (let i = fresh.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [fresh[i], fresh[j]] = [fresh[j], fresh[i]]; }
      candidates.current.push(...fresh);
      exhausted.current = !fresh.length || page.current > Math.min(data.total_pages || 1, 500);
    } catch (error) { setStatus(error.message); }
    finally { loading.current = false; }
  }, []);

  const appendOne = useCallback(async () => {
    const ownVersion = version.current;
    if (!candidates.current.length) await fillCandidates();
    if (ownVersion !== version.current) return false;
    while (candidates.current.length) {
      const candidate = candidates.current.shift();
      seen.current.add(candidate.id);
      try {
        const movie = await getMovieDetails(candidate.id);
        if (ownVersion !== version.current) return false;
        if (!trailerOf(movie)) continue;
        countRef.current += 1;
        setItems(current => [...current, movie]); setStatus(''); return true;
      } catch (error) { console.warn('Could not load Fhort:', error); }
    }
    if (!exhausted.current) return appendOne();
    setStatus('No more trailers found for this genre.'); return false;
  }, [fillCandidates]);

  const keepReady = useCallback(async (target = 3) => {
    if (adding.current) return;
    adding.current = true;
    while (countRef.current < target) if (!await appendOne()) break;
    adding.current = false;
  }, [appendOne]);
  ensureRef.current = keepReady;

  useEffect(() => {
    let cancelled = false;
    getMovieGenres().then(({ genres: all }) => {
      if (cancelled) return;
      setGenres([{ id: '', name: 'All' }, ...preferredGenres.map(name => all.find(g => g.name === name)).filter(Boolean)]);
    }).catch(error => setStatus(error.message));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => { if (genres.length) ensureRef.current?.(3); }, [genres]);

  const onVisible = useCallback(index => {
    setPreloadIndex(index + 1);
    if (index >= countRef.current - 2) ensureRef.current?.(countRef.current + 2);
  }, []);

  const selectGenre = async genre => {
    genreId.current = genre.id;
    version.current += 1; candidates.current = []; seen.current = new Set(); page.current = 1; exhausted.current = false;
    countRef.current = 0; adding.current = false;
    setItems([]); setStatus(`Loading ${genre.name === 'All' ? 'All' : genre.name} trailers…`);
    await keepReady(3);
  };

  return <main className="fhorts-shell">
    <div className="fhorts-topbar" onMouseEnter={() => setGenreOpen(true)} onMouseLeave={() => setGenreOpen(false)}>
      <button type="button" className="category-toggle">Categories</button>
    </div>
    <div className={`genre-rail${genreOpen ? ' visible' : ''}`} aria-label="Filter Clips by genre" onMouseEnter={() => setGenreOpen(true)} onMouseLeave={() => setGenreOpen(false)}>
      {genres.map((genre, index) => <button type="button" key={genre.id} className={`fhorts-genre${(genreId.current === String(genre.id) || (!genreId.current && index === 0)) ? ' active' : ''}`} onClick={() => selectGenre(genre)}>{genre.name === 'Science Fiction' ? 'Sci-Fi' : genre.name}</button>)}
    </div>
    <section className="fhorts-feed" id="fhorts-feed" ref={feed} aria-live="polite">
      {items.map((movie, index) => <Fhort key={`${genreId.current}-${movie.id}`} movie={movie} feed={feed} index={index} preload={preloadIndex === index} onVisible={onVisible} />)}
    </section>
    <p className={`fhorts-status${status ? ' show' : ''}`}>{status}</p>
  </main>;
}

function Fhort({ movie, feed, index, preload, onVisible }) {
  const card = useRef(null);
  const frame = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(false);
  const [src, setSrc] = useState('');
  useEffect(() => {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { setVisible(true); setPlaying(true); onVisible(index); }
      else { setVisible(false); setPlaying(false); const iframe = frame.current; iframe?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'mute', args: [] }), '*'); iframe?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }), '*'); }
    }), { root: feed.current, threshold: .7 });
    if (card.current) observer.observe(card.current);
    return () => observer.disconnect();
  }, [feed, index, onVisible]);
  useEffect(() => {
    if (visible && !src) setSrc(trailerUrl(trailerOf(movie).key));
    else if (preload && !src) setSrc(trailerUrl(trailerOf(movie).key, false));
  }, [movie, preload, src, visible]);
  const command = (func, args = []) => frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
  useEffect(() => {
    if (!visible || !src) return undefined;
    const timer = window.setTimeout(() => { command('playVideo'); command('unMute'); command('setVolume', [100]); command('setPlaybackQuality', ['hd720']); }, 700);
    const captions = window.setTimeout(() => { command('setOption', ['captions', 'track', { languageCode: 'off' }]); command('setOption', ['captions', 'reload']); }, 1200);
    return () => { window.clearTimeout(timer); window.clearTimeout(captions); };
  }, [visible, src]);
  const toggle = () => {
    if (!src) return;
    const next = !playing; setPlaying(next);
    const func = next ? 'playVideo' : 'pauseVideo';
    command(func); command(next ? 'unMute' : 'mute');
  };
  const trailer = trailerOf(movie);
  return <article className="fhort" ref={card} data-playing={String(playing)} style={{ '--fhort-backdrop': `url("${imageUrl(movie.backdrop_path, 'w1280')}")` }} onClick={event => { if (!event.target.closest('a')) toggle(); }}>
    <div className="fhort-video"><iframe ref={frame} src={src || undefined} title={`${titleOf(movie)} trailer`} allow="autoplay; encrypted-media; picture-in-picture" /></div>
    <div className="fhort-info"><div className="fhort-copy"><p className="eyebrow">Trailer spotlight</p><h2>{titleOf(movie)}</h2><p className="fhort-meta">{yearOf(movie)} <strong>★ {(movie.vote_average || 0).toFixed(1)}</strong> · {(movie.genres || []).map(genre => genre.name).join(' · ') || 'Movie trailer'}</p><p className="fhort-overview">{movie.overview || 'Discover your next movie night.'}</p><div className="fhort-actions"><a className="fhort-details" href={`/details?id=${movie.id}&type=movie`}>Details</a></div></div></div>
  </article>;
}
