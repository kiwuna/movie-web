import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getMovieDetails, getTVDetails, getTVSeason, imageUrl } from '../services/tmdb';
import { getWatchlist, isInWatchlist, toggleWatchlist, useLocalArray, WATCHLIST_KEY } from '../services/library';
import { downloadUrl, getDefaultDownloadSource, getDefaultPlayer, getProgress, getTVState, PLAYER_OPTIONS, progressKey, rememberWatch, saveDefaultPlayer, saveProgress, saveTVState, streamUrl } from '../services/playback';
import { ArrowIcon, ErrorState, MediaCard, useToast } from '../components/SiteChrome';
import { truncateDescription, useSeo } from '../services/seo';

const titleOf = item => item?.title || item?.name || 'Untitled';
const yearOf = item => (item?.release_date || item?.first_air_date || '').slice(0, 4) || '—';
const formatTime = value => {
  const seconds = Math.floor(Number.parseFloat(value));
  if (!Number.isFinite(seconds)) return '0:00';
  if (seconds >= 3600) return `${Math.floor(seconds / 3600)}h ${Math.floor(seconds % 3600 / 60)}m`;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

export default function DetailsPage() {
  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  const type = params.get('type') === 'tv' ? 'tv' : 'movie';
  const initialTV = type === 'tv' ? getTVState(id) : null;
  const hashEpisode = location.hash.match(/#s(\d+)e(\d+)/i);
  const [item, setItem] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [season, setSeason] = useState(initialTV?.season || (hashEpisode ? Number(hashEpisode[1]) : 1));
  const [episode, setEpisode] = useState(initialTV?.episode || (hashEpisode ? Number(hashEpisode[2]) : 1));
  const [selectedSource, setSelectedSource] = useState(getDefaultPlayer());
  const [loadedSource, setLoadedSource] = useState('');
  const [isPlayerOpen, setPlayerOpen] = useState(false);
  const [frameSrc, setFrameSrc] = useState('about:blank');
  const [episodes, setEpisodes] = useState([]);
  const [episodeLoading, setEpisodeLoading] = useState(false);
  const [episodeError, setEpisodeError] = useState('');
  const [episodeQuery, setEpisodeQuery] = useState('');
  const [pipActive, setPipActive] = useState(false);
  const [savedProgress, setSavedProgress] = useState(null);
  const [posterTilt, setPosterTilt] = useState({ rx: 0, ry: 0, px: 50, py: 50, hovered: false });
  const toast = useToast();
  const playerSection = useRef(null);
  const playerFrame = useRef(null);
  const pipWindow = useRef(null);
  const restoreFrame = useRef('');
  const loadedAt = useRef(0);
  const vidukiApi = useRef(1);
  useLocalArray(WATCHLIST_KEY);

  const validSeasons = useMemo(() => (item?.seasons || []).filter(value => value.season_number > 0), [item]);
  const trailer = useMemo(() => {
    const videos = item?.videos?.results || [];
    return videos.find(video => video.site === 'YouTube' && video.type === 'Trailer' && video.official)
      || videos.find(video => video.site === 'YouTube' && video.type === 'Trailer');
  }, [item]);
  const isSaved = item ? isInWatchlist(item.id, type) : false;
  const progress = item ? getProgress(progressKey(item.id, type, season, episode)) : null;
  const hasProgress = Number.parseFloat(progress) > 10;

  useEffect(() => {
    if (!id) { setError('Choose a movie or show from the catalog.'); setBusy(false); return undefined; }
    const controller = new AbortController();
    setBusy(true); setError('');
    (type === 'tv' ? getTVDetails(id, controller.signal) : getMovieDetails(id, controller.signal))
      .then(result => {
        setItem(result);
        if (type === 'tv') {
          const state = getTVState(result.id);
          if (state?.season) { setSeason(Number(state.season)); setEpisode(Number(state.episode) || 1); }
          else {
            const seasons = (result.seasons || []).filter(value => value.season_number > 0);
            if (seasons.length && !seasons.some(value => value.season_number === season)) setSeason(seasons[0].season_number);
          }
        }
      }).catch(fetchError => {
        if (fetchError.name === 'AbortError') return;
        const otherType = type === 'tv' ? 'movie' : 'tv';
        (otherType === 'tv' ? getTVDetails(id, controller.signal) : getMovieDetails(id, controller.signal))
          .then(() => { if (!controller.signal.aborted) location.replace(`/details?id=${encodeURIComponent(id)}&type=${otherType}${location.hash}`); })
          .catch(() => { if (!controller.signal.aborted) setError(fetchError.message); });
      }).finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [id, type]);

  useEffect(() => {
    if (!item || type !== 'tv' || !validSeasons.length) return undefined;
    const controller = new AbortController();
    setEpisodeLoading(true); setEpisodeError('');
    getTVSeason(item.id, season, controller.signal).then(result => setEpisodes(result.episodes || [])).catch(fetchError => { if (fetchError.name !== 'AbortError') { setEpisodes([]); setEpisodeError(fetchError.message); } }).finally(() => { if (!controller.signal.aborted) setEpisodeLoading(false); });
    return () => controller.abort();
  }, [item, season, type, validSeasons.length]);

  const scrollToPlayer = () => playerSection.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const startPlayback = useCallback((source, nextSeason = season, nextEpisode = episode) => {
    if (!item) return;
    const actualSource = source === 'trailer' && !trailer ? selectedSource : source;
    setPlayerOpen(true);
    setSelectedSource(actualSource);
    setLoadedSource(actualSource);
    setSavedProgress(getProgress(progressKey(item.id, type, nextSeason, nextEpisode)));
    loadedAt.current = Date.now();
    if (actualSource === 'viduki') vidukiApi.current = 1;
    if (type === 'tv') {
      setSeason(nextSeason); setEpisode(nextEpisode); saveTVState(item.id, nextSeason, nextEpisode);
      history.replaceState(null, '', `#s${nextSeason}e${nextEpisode}`);
    }
    if (actualSource !== 'trailer') {
      rememberWatch(item, type);
      saveDefaultPlayer(actualSource);
    }
    if (actualSource === 'trailer') setFrameSrc(`https://www.youtube-nocookie.com/embed/${trailer.key}?autoplay=1`);
    else setFrameSrc(streamUrl(actualSource, item, type, nextSeason, nextEpisode, vidukiApi.current));
    setTimeout(scrollToPlayer, 0);
  }, [episode, item, season, selectedSource, trailer, type]);

  useEffect(() => {
    if (item && ['#watch', '#preview'].includes(location.hash)) {
      const timer = window.setTimeout(() => {
        if (location.hash === '#preview') startPlayback('trailer');
        else startPlayback(selectedSource);
      }, 300);
      return () => window.clearTimeout(timer);
    }
    if (item && type === 'tv' && initialTV?.season) {
      const timer = window.setTimeout(() => { startPlayback(selectedSource, season, episode); }, 100);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [episode, initialTV?.season, item, season, selectedSource, startPlayback, type]);

  const closePlayer = () => {
    if (pipWindow.current) { pipWindow.current.close(); pipWindow.current = null; }
    setPipActive(false); setFrameSrc('about:blank'); setPlayerOpen(false);
  };
  const selectSeason = number => {
    setSeason(number); setEpisodeQuery('');
    if (type === 'tv') history.replaceState(null, '', `#s${number}e${episode}`);
  };
  const playEpisode = (number, episodeNumber) => {
    const source = selectedSource === 'trailer' ? getDefaultPlayer() : selectedSource;
    startPlayback(source, number, episodeNumber);
    toast(`Playing Season ${number}, Episode ${episodeNumber}`);
  };
  const playNextEpisode = () => {
    if (!item || type !== 'tv') return;
    if (!validSeasons.length) { toast('No episodes available'); return; }
    const current = validSeasons.find(value => value.season_number === season);
    if (!current) { toast('Season not found'); return; }
    let nextSeason = season, nextEpisode = episode + 1;
    if (nextEpisode > (current.episode_count || 0)) {
      const following = validSeasons.find(value => value.season_number === season + 1);
      if (!following) { toast("You've reached the end of the series"); return; }
      nextSeason = following.season_number; nextEpisode = 1;
    }
    const source = selectedSource === 'trailer' ? getDefaultPlayer() : selectedSource;
    startPlayback(source, nextSeason, nextEpisode);
    toast(`Playing Season ${nextSeason}, Episode ${nextEpisode}`);
  };
  const setDefaultPlayer = value => { setSelectedSource(value); saveDefaultPlayer(value); toast(`Default player set to ${value.charAt(0).toUpperCase() + value.slice(1)}`); };

  const onPlayerMessage = useCallback(event => {
    let data = event.data;
    if (typeof data === 'string') { try { data = JSON.parse(data); } catch { return; } }
    if (!data) return;
    const info = data.data?.player_info || data.player_info;
    const status = data.data?.player_status || data.player_status || data.event || data.status;
    const time = data.data?.player_progress ?? data.player_progress ?? data.currentTime ?? data.time;
    const eventSeason = Number.parseInt(info?.season ?? data.data?.season ?? data.season, 10);
    const eventEpisode = Number.parseInt(info?.episode ?? data.data?.episode ?? data.episode, 10);
    const isTV = info?.mediaType === 'tv' || data.mediaType === 'tv' || type === 'tv';
    const mediaId = info?.tmdb || info?.imdb || data.tmdb || data.imdb || item?.id;
    if (!item || (mediaId && String(mediaId) !== String(item.id))) return;
    if (isTV && eventEpisode > 0) {
      const nextSeason = eventSeason > 0 ? eventSeason : season;
      if (eventEpisode !== episode || nextSeason !== season) {
        const initialBurst = Date.now() - loadedAt.current < 1500;
        const extremeJump = Math.abs(eventEpisode - episode) > 1 && nextSeason === season;
        if (!initialBurst || !extremeJump) {
          loadedAt.current = 0; setSeason(nextSeason); setEpisode(eventEpisode);
          saveTVState(item.id, nextSeason, eventEpisode);
          setEpisodes([]);
          history.replaceState(null, '', `#s${nextSeason}e${eventEpisode}`);
        }
      }
    }
    if (!mediaId) return;
    if (['playing', 'paused', 'timeupdate'].includes(status) && typeof time === 'number' && time > 5) {
      const activeSeason = eventSeason || season, activeEpisode = eventEpisode || episode;
      saveProgress(progressKey(mediaId, isTV ? 'tv' : 'movie', activeSeason, activeEpisode), time);
      if (isTV) { saveProgress(`progress_${mediaId}`, time); saveTVState(mediaId, activeSeason, activeEpisode); }
      setSavedProgress(time);
    }
    if (['completed', 'ended'].includes(status) && isTV) {
      const seasonNumber = eventSeason || season;
      const completedEpisode = eventEpisode || episode;
      const seasonInfo = validSeasons.find(value => value.season_number === seasonNumber);
      let nextSeason = seasonNumber;
      let next = completedEpisode + 1;
      if (next > (seasonInfo?.episode_count || 0)) {
        const nextSeasonInfo = validSeasons.find(value => value.season_number === seasonNumber + 1);
        if (!nextSeasonInfo) { toast("You've reached the end of the series"); return; }
        nextSeason = nextSeasonInfo.season_number;
        next = 1;
      }
      toast(`Episode completed. Up next: Episode ${next}`);
      setSeason(nextSeason); setEpisode(next); saveTVState(item.id, nextSeason, next);
      history.replaceState(null, '', `#s${nextSeason}e${next}`);
      setFrameSrc(streamUrl(loadedSource || 'vidsrc', item, 'tv', nextSeason, next, vidukiApi.current));
    }
  }, [episode, item, loadedSource, season, toast, type, validSeasons]);

  useEffect(() => { window.addEventListener('message', onPlayerMessage); return () => window.removeEventListener('message', onPlayerMessage); }, [onPlayerMessage]);

  useEffect(() => {
    const onViduki = event => {
      if (event.origin !== 'https://www.viduki.net') return;
      let data = event.data;
      if (typeof data === 'string') { try { data = JSON.parse(data); } catch { return; } }
      if (data?.type === 'MEDIA_DATA' && data.data) { try { localStorage.setItem('vidukinet-Progress', JSON.stringify(data.data)); } catch {} }
      if (data?.type === 'viduki:all-servers-failed' && loadedSource === 'viduki' && item) {
        if (vidukiApi.current < 4) { vidukiApi.current += 1; setFrameSrc(streamUrl('viduki', item, type, season, episode, vidukiApi.current)); }
        else toast('Viduki: no working server found for this title');
      }
    };
    const onVidstuck = event => {
      if (event.origin !== 'https://vidstuck.cc' || typeof event.data !== 'string') return;
      let data; try { data = JSON.parse(event.data); } catch { return; }
      if (!data || typeof data.timestamp !== 'number' || data.timestamp <= 5) return;
      const mediaId = data.id || item?.id; if (!mediaId) return;
      const isTV = data.type === 'tv' || data.type === 'anime' || type === 'tv';
      const s = Number.parseInt(data.season, 10) || season, ep = Number.parseInt(data.episode, 10) || episode;
      saveProgress(progressKey(mediaId, isTV ? 'tv' : 'movie', s, ep), data.timestamp);
      saveProgress(`progress_${mediaId}`, data.timestamp);
      if (isTV) saveTVState(mediaId, s, ep);
      setSavedProgress(data.timestamp);
    };
    window.addEventListener('message', onViduki); window.addEventListener('message', onVidstuck);
    return () => { window.removeEventListener('message', onViduki); window.removeEventListener('message', onVidstuck); };
  }, [episode, item, loadedSource, season, toast, type]);

  const togglePiP = async () => {
    if (pipWindow.current) { pipWindow.current.close(); pipWindow.current = null; if (restoreFrame.current) setFrameSrc(restoreFrame.current); restoreFrame.current = ''; setPipActive(false); return; }
    if (!('documentPictureInPicture' in window)) { toast('Picture-in-Picture is not supported in this browser'); return; }
    try {
      const currentSrc = frameSrc;
      restoreFrame.current = currentSrc;
      let pipSrc = currentSrc;
      const saved = item ? getProgress(progressKey(item.id, type, season, episode)) : null;
      if (saved && Number.parseFloat(saved) > 10 && !pipSrc.includes('startAt=')) pipSrc += `${pipSrc.includes('?') ? '&' : '?'}startAt=${Math.floor(Number.parseFloat(saved))}`;
      setFrameSrc('about:blank');
      const pip = await window.documentPictureInPicture.requestWindow({ width: 1280, height: 720 });
      pipWindow.current = pip; pip.document.title = titleOf(item);
      const style = pip.document.createElement('style');
      style.textContent = '*{margin:0;padding:0;box-sizing:border-box}html,body{background:#000;overflow:hidden;width:100%;height:100%;display:flex;align-items:center;justify-content:center}iframe{position:absolute;width:100%;height:100%;border:0;display:block;object-fit:contain}';
      pip.document.head.appendChild(style);
      const frame = pip.document.createElement('iframe'); frame.src = pipSrc; frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture'; frame.allowFullscreen = true;
      pip.document.body.appendChild(frame);
      pip.addEventListener('pagehide', () => { pipWindow.current = null; setPipActive(false); if (restoreFrame.current) setFrameSrc(restoreFrame.current); restoreFrame.current = ''; });
      setPipActive(true); toast('Picture-in-Picture mode enabled');
    } catch (error) { console.error('PiP error:', error); toast('Failed to enable Picture-in-Picture'); pipWindow.current = null; if (restoreFrame.current) setFrameSrc(restoreFrame.current); restoreFrame.current = ''; }
  };

  const clearProgress = () => {
    if (!item) return;
    const keys = [];
    for (let index = 0; index < localStorage.length; index++) { const key = localStorage.key(index); if (key && (key.startsWith(`progress_${item.id}`) || key === `tv_state_${item.id}`)) keys.push(key); }
    keys.forEach(key => { localStorage.removeItem(key); sessionStorage.removeItem(key); });
    setSavedProgress(null); location.reload();
  };
  const toggleSave = () => {
    if (!item) { toast('Nothing to save'); return; }
    const saved = toggleWatchlist({ ...item, media_type: type });
    toast(saved ? 'Added to watchlist' : 'Removed from watchlist');
  };

  const releaseYear = (item?.release_date || item?.first_air_date || '').slice(0, 4);
  const detailsTitle = item ? `${titleOf(item)}${releaseYear ? ` (${releaseYear})` : ''} — Zanora` : 'Details — Zanora';
  const detailsDescription = item
    ? truncateDescription(`${titleOf(item)}${releaseYear ? ` (${releaseYear})` : ''} — ${type === 'tv' ? 'TV series' : 'movie'} on Zanora. ${(item.overview || '').trim()}`)
    : 'Movie and TV show details on Zanora.';
  const detailsImage = item?.backdrop_path ? imageUrl(item.backdrop_path, 'w780') : item?.poster_path ? imageUrl(item.poster_path, 'w500') : undefined;
  const canonical = id ? `/details?id=${encodeURIComponent(id)}&type=${type}` : '/details';
  const mediaJsonLd = item ? buildMediaJsonLd(item, type, titleOf(item), detailsImage, canonical) : undefined;
  useSeo({
    title: detailsTitle,
    description: detailsDescription,
    canonical,
    image: detailsImage,
    ogType: type === 'tv' ? 'video.tv_show' : 'video.movie',
    twitterCard: 'summary_large_image',
    jsonLd: mediaJsonLd,
  });

  if (busy) return <main id="details"><section className="detail-hero"><div className="detail-content"><p className="eyebrow">Loading title…</p></div></section></main>;
  if (error || !item) return <main id="details"><div className="catalog-page"><ErrorState error={error || 'Choose a movie or show from the catalog.'} /></div></main>;

  const title = titleOf(item);
  const release = item.first_air_date || item.release_date || 'Not available';
  const director = item.credits?.crew?.find(person => person.job === 'Director')?.name || 'Not available';
  const recommended = (item.recommendations?.results || item.similar?.results || []).slice(0, 6);
  const filteredEpisodes = episodes.filter(ep => !episodeQuery || `${ep.name || ''} S${season}E${ep.episode_number}`.toLowerCase().includes(episodeQuery.toLowerCase()));
  const countText = episodeQuery ? `${filteredEpisodes.length} matching` : `${episodes.length} Episodes`;
  const resumeAvailable = Number.parseFloat(savedProgress ?? progress) > 10;
  const hasValidSeasons = type === 'tv' && validSeasons.length > 0;

  return <main id="details">
    <section className="detail-hero" style={{ backgroundImage: `url('${imageUrl(item.backdrop_path, 'w1280')}')` }}>
      <div className="detail-content"><p className="eyebrow">{type === 'tv' ? 'TV series' : 'Feature film'}</p><h1>{title}</h1><div className="meta"><span>{yearOf(item)}</span><span className="rating">★ {(item.vote_average || 0).toFixed(1)}</span><span>{(item.genres || []).map(genre => genre.name).join(' · ')}</span></div>
        <div className="watch-actions">
          {resumeAvailable ? <><button className="button primary" onClick={() => { startPlayback(selectedSource, season, episode); scrollToPlayer(); }}>{type === 'tv' ? `↩ Resume S${season}E${episode} (${formatTime(savedProgress ?? progress)})` : `↩ Resume from ${formatTime(savedProgress ?? progress)}`}</button><button className="button secondary" onClick={clearProgress} title="Start over"><img src="/assets/Logos/play-button.png" alt="Play" className="btn-play-icon" /> Watch from start</button></> : <button className="button primary" onClick={() => { startPlayback(selectedSource, 1, 1); scrollToPlayer(); }}><img src="/assets/Logos/play-button.png" alt="Play" className="btn-play-icon" /> Watch now</button>}
          <a className="button secondary download-btn" href={downloadUrl(getDefaultDownloadSource(), title)} target="_blank" rel="noopener noreferrer" title={`Download ${title}`}><DownloadIcon /> Download</a>
          <button className={`button secondary watchlist-btn${isSaved ? ' active' : ''}`} id="watchlist-btn" onClick={toggleSave} title={isSaved ? 'Remove from watchlist' : 'Add to watchlist'}><BookmarkIcon /><span>{isSaved ? 'Saved' : 'Save'}</span></button>
        </div>
      </div>
      <div className="detail-hero-poster" onMouseMove={tiltPoster} onMouseEnter={() => setPosterTilt(value => ({ ...value, hovered: true }))} onMouseLeave={resetPoster}><div className="detail-poster-inner" style={{ transition: posterTilt.hovered ? 'transform 0.12s ease-out, box-shadow 0.3s ease' : undefined, transform: `perspective(1000px) rotateX(${posterTilt.rx.toFixed(2)}deg) rotateY(${posterTilt.ry.toFixed(2)}deg) scale3d(${posterTilt.hovered ? '1.04,1.04,1.04' : '1,1,1'})` }}><img className="detail-poster" src={imageUrl(item.poster_path)} alt={`${title} poster`} decoding="async" /><div className="poster-shine" style={{ background: `radial-gradient(circle at ${posterTilt.px.toFixed(1)}% ${posterTilt.py.toFixed(1)}%, rgba(255,255,255,.28) 0%, rgba(255,255,255,0) 65%)` }} /></div></div>
    </section>

    <section className={`preview content-section${isPlayerOpen ? '' : ' player-hidden'}`} id="player-section" ref={playerSection}>
      <div className="player-header"><span className="player-title" id="player-title">{title}{type === 'tv' ? ` — Season ${season}, Episode ${episode}` : ''} ({loadedSource ? labelOf(loadedSource) : labelOf(selectedSource)} Server)</span><div className="player-controls-right"><div className="default-player-selector"><label className="fact-label" htmlFor="default-player-select">Default Player:</label><select className="default-player-select" id="default-player-select" value={selectedSource} onChange={event => setDefaultPlayer(event.target.value)}>{PLAYER_OPTIONS.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></div><span className="player-status-badge">Stream Player</span><button type="button" className="player-close-btn" onClick={closePlayer} title="Close player">✕ Close</button></div></div>
      <div className="player-body">
        {hasValidSeasons && <aside className={`seasons-section${isPlayerOpen ? '' : ' seasons-hidden'}`}><div className="seasons-header"><div className="seasons-heading-left"><span className="fact-label">Episodes</span><span className="ep-count-pill" id="ep-count-pill">{episodeLoading ? 'Episodes' : countText}</span></div><div className="seasons-controls"><input type="text" className="episodes-search-input" id="ep-search" placeholder="Search ep..." value={episodeQuery} onChange={event => setEpisodeQuery(event.target.value)} /><div className="season-select-wrapper"><select className="season-select" id="season-dropdown" value={season} onChange={event => selectSeason(Number(event.target.value))}>{validSeasons.map(value => <option value={value.season_number} key={value.season_number}>S{value.season_number} ({value.episode_count || 0} eps)</option>)}</select></div></div></div><div className="episodes-scroll-wrapper"><div className="episodes-container" id="episodes-list">{episodeLoading ? <div className="episodes-loader"><p className="result-count">Loading season episodes…</p></div> : episodeError ? <p className="result-count">{episodeError}</p> : !episodes.length ? <p className="result-count">No episodes found for this season.</p> : filteredEpisodes.map(ep => <div className={`episode-card${season === Number(season) && episode === ep.episode_number ? ' active' : ''}`} id={`ep-${season}-${ep.episode_number}`} key={ep.id || ep.episode_number} onClick={() => playEpisode(season, ep.episode_number)}><div className="ep-info"><div className="ep-header"><span className="ep-badge">S{season}E{ep.episode_number}</span><h4 className="ep-name">{ep.name || `Episode ${ep.episode_number}`}</h4><span className="ep-meta">{ep.runtime ? `${ep.runtime} min` : ''} {ep.air_date ? `· ${ep.air_date}` : ''}</span></div></div><button type="button" className="ep-play-btn" onClick={event => { event.stopPropagation(); playEpisode(season, ep.episode_number); }} aria-label="Play episode">{episode === ep.episode_number ? 'Playing' : 'Play'}</button></div>)}</div></div></aside>}
        <div className="player-container"><iframe id="media-player" ref={playerFrame} src={frameSrc} title={`${title} player`} frameBorder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen /></div>
        <aside className={`source-panel${isPlayerOpen ? '' : ' source-panel-hidden'}`}><span className="fact-label">Video Sources</span><div className="source-options">{PLAYER_OPTIONS.map(([source, label]) => <button key={source} className={`source-option${loadedSource === source ? ' active' : ''}`} id={`source-${source}`} type="button" onClick={() => { startPlayback(source); scrollToPlayer(); }}><span>{label}</span></button>)}{trailer && <button className={`source-option${loadedSource === 'trailer' ? ' active' : ''}`} id="source-trailer" type="button" onClick={() => { startPlayback('trailer'); scrollToPlayer(); }}><span>Official Trailer</span></button>}<button className={`source-option pip-option${pipActive ? ' active' : ''}`} id="pip-btn" type="button" onClick={togglePiP}><img src="/assets/PIP.svg" alt="Picture in Picture" className="pip-icon" /><span>Picture in Picture</span></button>{type === 'tv' && <button className="source-option next-ep-option" id="next-ep-btn" type="button" onClick={playNextEpisode}><NextIcon /><span>Next Episode</span></button>}</div></aside>
      </div>
    </section>

    <section className="details-body"><div className="details-sidebar"><img className="detail-poster" src={imageUrl(item.poster_path)} alt={`${title} poster`} decoding="async" /></div><div className="details-main"><p className="detail-description">{item.overview || 'No overview is available.'}</p><div className="facts"><div><span className="fact-label">{type === 'tv' ? 'First aired' : 'Release date'}</span><span className="fact-value">{release}</span></div><div><span className="fact-label">{type === 'tv' ? 'Seasons' : 'Runtime'}</span><span className="fact-value">{type === 'tv' ? item.number_of_seasons : `${item.runtime || '—'} min`}</span></div>{type === 'movie' && <div><span className="fact-label">Director</span><span className="fact-value">{director}</span></div>}</div><div className="cast-section"><span className="fact-label">Cast</span><div className="cast-list">{item.credits?.cast?.length ? item.credits.cast.slice(0, 12).map(person => <a className="cast-item" key={person.id} href={`/actor?id=${person.id}`} title={`View ${person.name}'s filmography`}><img className="cast-image" src={person.profile_path ? imageUrl(person.profile_path, 'w185') : 'https://placehold.co/185x278/161a23/a7abb6?text=No+Image'} alt={person.name} loading="lazy" /><span className="cast-name">{person.name}</span></a>) : 'Not available'}</div></div></div></section>
    {recommended.length > 0 && <Recommendations items={recommended} type={type} />}
  </main>;

  function tiltPoster(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left, y = event.clientY - rect.top;
    const rx = -((y / rect.height) * 2 - 1) * 14, ry = ((x / rect.width) * 2 - 1) * 14;
    const px = Math.max(0, Math.min(100, x / rect.width * 100)), py = Math.max(0, Math.min(100, y / rect.height * 100));
    setPosterTilt({ rx, ry, px, py, hovered: true });
  }
  function resetPoster() { setPosterTilt(value => ({ ...value, rx: 0, ry: 0, hovered: false })); }
}

function Recommendations({ items, type }) {
  const row = useRef(null);
  return <section className="content-section"><div className="section-heading"><h2>You may also like</h2><div className="row-nav-btns"><button className="row-scroll-btn prev" aria-label="Scroll left" onClick={() => row.current?.scrollBy({ left: -row.current.clientWidth * .75, behavior: 'smooth' })}>‹</button><button className="row-scroll-btn next" aria-label="Scroll right" onClick={() => row.current?.scrollBy({ left: row.current.clientWidth * .75, behavior: 'smooth' })}>›</button></div></div><div className="card-row" ref={row}>{items.map(item => <MediaCard item={item} type={type} key={item.id} />)}</div></section>;
}

function buildMediaJsonLd(item, type, title, image, canonical) {
  const isTV = type === 'tv';
  const date = isTV ? item.first_air_date : item.release_date;
  const schemaType = isTV ? 'TVSeries' : 'Movie';
  const media = {
    '@context': 'https://schema.org',
    '@type': schemaType,
    name: title,
    url: `${location.origin}${canonical}`,
    ...(image ? { image } : {}),
    ...(item.overview ? { description: truncateDescription(item.overview, 500) } : {}),
    ...(date ? { [isTV ? 'startDate' : 'datePublished']: date } : {}),
    ...(item.genres?.length ? { genre: item.genres.map(genre => genre.name) } : {}),
  };
  if (Number(item.vote_count) > 0 && Number(item.vote_average) > 0) {
    media.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(item.vote_average).toFixed(1),
      ratingCount: item.vote_count,
      bestRating: 10,
      worstRating: 0,
    };
  }
  if (isTV) {
    if (item.number_of_seasons) media.numberOfSeasons = item.number_of_seasons;
    const creator = item.credits?.crew?.find(person => person.job === 'Creator');
    if (creator) media.creator = { '@type': 'Person', name: creator.name };
  } else {
    const director = item.credits?.crew?.find(person => person.job === 'Director');
    if (director) media.director = { '@type': 'Person', name: director.name };
  }
  const cast = (item.credits?.cast || []).slice(0, 5).map(person => ({ '@type': 'Person', name: person.name }));
  if (cast.length) media.actor = cast;

  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${location.origin}/home` },
      { '@type': 'ListItem', position: 2, name: isTV ? 'TV Shows' : 'Movies', item: `${location.origin}${isTV ? '/tv' : '/movies'}` },
      { '@type': 'ListItem', position: 3, name: title },
    ],
  };
  return [media, breadcrumb];
}

function labelOf(source) { return ({ vidsrc: 'VidSrc', vidrock: 'VidRock', vidup: 'VidUp', viduki: 'Viduki', vidstuck: 'VidStuck', vidfast: 'VidFast', vidnest: 'VidNest', vidapi: 'VidApi', trailer: 'Official Trailer' })[source] || 'VidSrc'; }
function BookmarkIcon() { return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /></svg>; }
function DownloadIcon() { return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>; }
function NextIcon() { return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>; }
