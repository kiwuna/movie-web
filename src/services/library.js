import { useSyncExternalStore } from 'react';

export const HISTORY_KEY = 'zanora_watched_history';
export const WATCHLIST_KEY = 'zanora_watchlist';
const signal = () => window.dispatchEvent(new Event('zanora:storage'));

function readArray(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function writeArray(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    signal();
  } catch (error) {
    console.error(`Failed to save ${key}:`, error);
  }
}

export const getHistory = () => readArray(HISTORY_KEY);
export const saveHistory = value => writeArray(HISTORY_KEY, value);
export const getWatchlist = () => readArray(WATCHLIST_KEY);
export const saveWatchlist = value => writeArray(WATCHLIST_KEY, value);

export function addToHistory(item) {
  const history = getHistory();
  const normalized = {
    id: item.id,
    title: item.title || item.name,
    poster_path: item.poster_path,
    backdrop_path: item.backdrop_path,
    release_date: item.release_date || item.first_air_date,
    vote_average: item.vote_average,
    genres: item.genres || [],
    media_type: item.media_type || 'movie',
    watched_at: Date.now(),
  };
  saveHistory([normalized, ...history.filter(entry => entry.id !== item.id)]);
}

export function removeFromHistory(id) {
  const next = getHistory().filter(item => item.id !== id);
  saveHistory(next);
  return next;
}

export const clearHistory = () => saveHistory([]);
export const clearWatchlist = () => saveWatchlist([]);
export const isInWatchlist = (id, type) => getWatchlist().some(item => item.id === id && (item.media_type || 'movie') === type);

export function toggleWatchlist(item) {
  const type = item.media_type === 'tv' ? 'tv' : 'movie';
  const current = getWatchlist();
  const exists = current.some(entry => entry.id === item.id && (entry.media_type || 'movie') === type);
  if (exists) {
    saveWatchlist(current.filter(entry => !(entry.id === item.id && (entry.media_type || 'movie') === type)));
    return false;
  }
  saveWatchlist([{ ...item, media_type: type, saved_at: Date.now() }, ...current]);
  return true;
}

export function useLocalArray(key) {
  const snapshot = useSyncExternalStore(
    callback => {
      window.addEventListener('zanora:storage', callback);
      window.addEventListener('storage', callback);
      return () => {
        window.removeEventListener('zanora:storage', callback);
        window.removeEventListener('storage', callback);
      };
    },
    () => JSON.stringify(readArray(key)),
    () => '[]',
  );
  return JSON.parse(snapshot);
}

