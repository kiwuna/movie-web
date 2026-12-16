const apiUrl = '/api/tmdb';
const imageBase = 'https://image.tmdb.org/t/p/';

export function imageUrl(path, size = 'w500') {
  return path ? `${imageBase}${size}${path}` : 'https://placehold.co/500x750/161a23/a7abb6?text=No+Image';
}

export async function apiRequest(endpoint, params = {}, signal) {
  const query = new URLSearchParams({ endpoint, language: 'en-US', ...params });
  let response;
  try {
    response = await fetch(`${apiUrl}?${query}`, { signal });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('No Internet Connection');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 502 || /reach TMDB/i.test(data.error || '')) throw new Error('No Internet Connection');
    throw new Error(data.error || 'TMDB is unavailable right now.');
  }
  return data;
}

export const getTrendingMovies = signal => apiRequest('trending/movie/week', {}, signal);
export const getPopularMovies = (params, signal) => apiRequest('movie/popular', params, signal);
export const getTopRatedMovies = (params, signal) => apiRequest('movie/top_rated', params, signal);
export const getNowPlayingMovies = signal => apiRequest('movie/now_playing', {}, signal);
export const getUpcomingMovies = signal => apiRequest('movie/upcoming', {}, signal);
export const getPopularTV = (params, signal) => apiRequest('tv/popular', params, signal);
export const getMovieGenres = signal => apiRequest('genre/movie/list', {}, signal);
export const getTVGenres = signal => apiRequest('genre/tv/list', {}, signal);
export const searchMovies = (query, params = {}, signal) => apiRequest('search/movie', { query, ...params }, signal);
export const searchTV = (query, params = {}, signal) => apiRequest('search/tv', { query, ...params }, signal);
export const searchAll = (query, params = {}, signal) => apiRequest('search/multi', { query, ...params }, signal);
export const discoverMovies = (params, signal) => apiRequest('discover/movie', params, signal);
export const discoverTV = (params, signal) => apiRequest('discover/tv', params, signal);
export const getMovieDetails = (id, signal) => apiRequest(`movie/${id}`, { append_to_response: 'credits,recommendations,similar,videos' }, signal);
export const getTVDetails = (id, signal) => apiRequest(`tv/${id}`, { append_to_response: 'credits,recommendations,similar,videos' }, signal);
export const getTVSeason = (id, season, signal) => apiRequest(`tv/${id}/season/${season}`, {}, signal);
export const getPersonDetails = (id, signal) => apiRequest(`person/${id}`, {}, signal);
export const getPersonMovieCredits = (id, signal) => apiRequest(`person/${id}/movie_credits`, {}, signal);
export const getPersonTVCredits = (id, signal) => apiRequest(`person/${id}/tv_credits`, {}, signal);
