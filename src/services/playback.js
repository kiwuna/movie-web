import { addToHistory } from './library';

export const PLAYER_OPTIONS = [['vidsrc', 'VidSrc'], ['vidrock', 'VidRock'], ['vidup', 'VidUp'], ['viduki', 'Viduki'], ['vidstuck', 'VidStuck'], ['vidfast', 'VidFast'], ['vidnest', 'VidNest'], ['vidapi', 'VidApi']];
export const getDefaultPlayer = () => {
  try { const value = localStorage.getItem('default_player') || 'vidsrc'; return value === 'zxcprime' ? 'viduki' : value; } catch { return 'vidsrc'; }
};
export const saveDefaultPlayer = value => { try { localStorage.setItem('default_player', value); } catch {} };

export const DOWNLOAD_SOURCES = [
  ['omnisave', 'OmniSave', title => `https://videodownloader.site/?${new URLSearchParams({ q: title }).toString()}`],
  ['pahe', 'Pahe', title => `https://pahe.ink/?s=${encodeURIComponent(title)}`],
];
export const getDefaultDownloadSource = () => {
  try {
    const value = localStorage.getItem('default_download_source') || 'omnisave';
    return DOWNLOAD_SOURCES.some(([id]) => id === value) ? value : 'omnisave';
  } catch { return 'omnisave'; }
};
export const saveDefaultDownloadSource = value => { try { localStorage.setItem('default_download_source', value); } catch {} };
export const downloadUrl = (source, title) => {
  const entry = DOWNLOAD_SOURCES.find(([id]) => id === source) || DOWNLOAD_SOURCES[0];
  return entry[2](title);
};
export const progressKey = (id, type, season = 1, episode = 1) => type === 'tv' ? `progress_${id}_s${season}_e${episode}` : `progress_${id}`;
export const getProgress = key => { try { return sessionStorage.getItem(key) || localStorage.getItem(key); } catch { return null; } };
export function saveProgress(key, value) { try { localStorage.setItem(key, String(value)); sessionStorage.setItem(key, String(value)); } catch {} }
export function getTVState(id) { try { return JSON.parse(getProgress(`tv_state_${id}`) || 'null'); } catch { return null; } }
export function saveTVState(id, season, episode) { saveProgress(`tv_state_${id}`, JSON.stringify({ season: Number(season), episode: Number(episode) })); }

export function streamUrl(source, item, type, season = 1, episode = 1, vidukiApi = 1) {
  const { id } = item;
  const tvPath = `${id}/${season}/${episode}`;
  switch (source) {
    case 'vidsrc': {
      const saved = getProgress(progressKey(id, type, season, episode));
      const startAt = saved && Number.parseFloat(saved) > 10 ? `&startAt=${Math.floor(Number.parseFloat(saved))}` : '';
      return type === 'tv' ? `https://vidsrc.sh/embed/tv/${tvPath}?autoplay=1&autonext=1${startAt}` : `https://vidsrc.sh/embed/movie/${id}?autoplay=1${startAt}`;
    }
    case 'vidapi': return type === 'tv' ? `https://vaplayer.ru/embed/tv/${tvPath}` : `https://vaplayer.ru/embed/movie/${id}`;
    case 'vidfast': return type === 'tv' ? `https://vidfast.vc/tv/${tvPath}?autoPlay=true` : `https://vidfast.vc/movie/${id}?autoPlay=true`;
    case 'vidup': return type === 'tv' ? `https://vidup.to/tv/${tvPath}` : `https://vidup.to/movie/${id}?autoPlay=true`;
    case 'vidrock': return type === 'tv' ? `https://vidrock.to/tv/${tvPath}` : `https://vidrock.to/movie/${id}`;
    case 'viduki': return `https://www.viduki.net/${vidukiApi}/${type === 'tv' ? 'tv' : 'movie'}/${type === 'tv' ? tvPath : id}`;
    case 'vidstuck': {
      const saved = getProgress(progressKey(id, type, season, episode));
      const params = ['subtitle=english'];
      if (saved && Number.parseFloat(saved) > 10) params.push(`progress=${Math.floor(Number.parseFloat(saved))}`);
      return `https://vidstuck.cc/embed/${type === 'tv' ? `tv/${tvPath}` : `movie/${id}`}?${params.join('&')}`;
    }
    case 'vidnest': return type === 'tv' ? `https://vidnest.fun/tv/${tvPath}` : `https://vidnest.fun/movie/${id}`;
    default: return '';
  }
}

export function rememberWatch(item, type) {
  addToHistory({ ...item, media_type: type });
}
