import { discoverMovies, discoverTV, getMovieDetails, getTVDetails } from './tmdb';

const GENRE_MAP = {
  Action: 28,
  Adventure: 12,
  Animation: 16,
  Comedy: 35,
  Crime: 80,
  Documentary: 99,
  Drama: 18,
  Family: 10751,
  Fantasy: 14,
  History: 36,
  Horror: 27,
  Music: 10402,
  Mystery: 9648,
  Romance: 10749,
  SciFi: 878,
  TVMovie: 10770,
  Thriller: 53,
  War: 10752,
  Western: 37
};

export async function evaluateRecommendation(answers) {
  const { media_type, animation, feel, energy, seriousness, runtime, era, popularity, romance, chaos, character } = answers;

  const params = {
    sort_by: 'popularity.desc',
    'vote_count.gte': '60',
    'vote_average.gte': '5.8'
  };

  // 0. Media type filter (Movie vs TV)
  if (media_type === 'movie') {
    // Default is movie, no special params needed
  } else if (media_type === 'tv') {
    // Need to search TV instead
    return await evaluateTVRecommendation(answers);
  }

  // 0.5 Animation filter
  let withGenres = [];
  let withoutGenres = [];

  if (animation === 'animated') {
    withGenres.push(GENRE_MAP.Animation);
  } else if (animation === 'live_action') {
    withoutGenres.push(GENRE_MAP.Animation);
  }

  // Runtime filter (only applies to movies)
  if (runtime === 'under_90') {
    params['with_runtime.lte'] = '95';
  } else if (runtime === '90_120') {
    params['with_runtime.gte'] = '88';
    params['with_runtime.lte'] = '125';
  } else if (runtime === 'over_120') {
    params['with_runtime.gte'] = '120';
  }

  // 1. Era filter (Hard filter when specific, else left open)
  const currentYear = new Date().getFullYear();
  if (era === 'recent') {
    params['primary_release_date.gte'] = '2020-01-01';
    params['primary_release_date.lte'] = `${currentYear}-12-31`;
  } else if (era === '2010s') {
    params['primary_release_date.gte'] = '2010-01-01';
    params['primary_release_date.lte'] = '2019-12-31';
  } else if (era === '2000s') {
    params['primary_release_date.gte'] = '2000-01-01';
    params['primary_release_date.lte'] = '2009-12-31';
  } else if (era === 'older') {
    params['primary_release_date.lte'] = '1999-12-31';
    params['primary_release_date.gte'] = '1970-01-01';
  }

  // 3. Primary Genre Hints for pool discovery
  // We add primary genre filters so TMDB returns a strictly relevant pool.
  let poolGenre = null;
  if (feel === 'scared') poolGenre = GENRE_MAP.Horror;
  else if (feel === 'laugh') poolGenre = GENRE_MAP.Comedy;
  else if (feel === 'fall_in_love' || romance === 'whole_thing') poolGenre = GENRE_MAP.Romance;
  else if (feel === 'badass') poolGenre = GENRE_MAP.Action;
  else if (feel === 'stressed') poolGenre = GENRE_MAP.Thriller;
  else if (feel === 'think') poolGenre = `${GENRE_MAP.Mystery},${GENRE_MAP.SciFi}`;
  else if (feel === 'feel_something' || seriousness === 'destroy_me') poolGenre = GENRE_MAP.Drama;
  else if (feel === 'warm') poolGenre = `${GENRE_MAP.Comedy},${GENRE_MAP.Family}`;

  if (poolGenre) {
    withGenres.push(poolGenre);
  }

  if (withGenres.length > 0) {
    params.with_genres = withGenres.join(',');
  }
  if (withoutGenres.length > 0) {
    params.without_genres = withoutGenres.join(',');
  }

  // 4. Popularity parameters
  if (popularity === 'hidden_gem') {
    params.sort_by = 'vote_average.desc';
    params['vote_count.gte'] = '120';
    params['vote_count.lte'] = '2000';
  } else if (popularity === 'everyone') {
    params.sort_by = 'popularity.desc';
    params['vote_count.gte'] = '400';
  } else if (popularity === 'popular_subtle') {
    params.sort_by = 'vote_average.desc';
    params['vote_count.gte'] = '300';
  }

  // Fetch pool (try page 1 and page 2 for greater candidate variety)
  let candidates = [];
  try {
    const pageToFetch = (popularity === 'popular_subtle' || popularity === 'surprise') ? 2 : 1;
    const res1 = await discoverMovies({ ...params, page: 1 });
    candidates = candidates.concat(res1.results || []);

    if (candidates.length < 10) {
      // Fallback: relax runtime and strict vote thresholds while KEEPING genre intact
      const relaxedParams = { ...params };
      delete relaxedParams['with_runtime.lte'];
      delete relaxedParams['with_runtime.gte'];
      relaxedParams['vote_count.gte'] = '20';
      relaxedParams['vote_average.gte'] = '5.0';
      const fallbackRes = await discoverMovies({ ...relaxedParams, page: 1 });
      candidates = candidates.concat(fallbackRes.results || []);
    }

    if (candidates.length >= 10 && (popularity === 'surprise' || popularity === 'popular_subtle')) {
      const res2 = await discoverMovies({ ...params, page: pageToFetch });
      candidates = candidates.concat(res2.results || []);
    }
  } catch (e) {
    console.warn('First discover attempt failed, retrying with broader params:', e);
    // Keep genre in fallback so we never return a completely unrelated genre
    const fallbackParams = { sort_by: 'popularity.desc', page: 1 };
    if (params.with_genres) fallbackParams.with_genres = params.with_genres;
    const fallback = await discoverMovies(fallbackParams);
    candidates = fallback.results || [];
  }

  // Filter duplicates and movies without overview or poster
  const seen = new Set();
  candidates = candidates.filter(m => {
    if (!m.id || !m.title || !m.poster_path || seen.has(m.id)) return false;
    seen.add(m.id);
    return true;
  });

  if (candidates.length === 0) {
    throw new Error('No movies matched your current combination. Try tweaking your answers!');
  }

  // 5. Local Multi-Variable Scoring System
  const scoredCandidates = candidates.map(movie => {
    const score = calculateLocalScore(movie, answers);
    return { movie, score };
  });

  // Sort descending by score
  scoredCandidates.sort((a, b) => b.score - a.score);

  // Pick from top 3 candidates with weighted randomness so repeated runs are not identical
  const topSlice = scoredCandidates.slice(0, Math.min(4, scoredCandidates.length));
  const chosenIndex = Math.floor(Math.random() * topSlice.length);
  const chosen = topSlice[chosenIndex].movie;

  // Fetch detailed movie info (runtime, genres, videos for trailer)
  try {
    const fullDetails = await getMovieDetails(chosen.id);
    return fullDetails || chosen;
  } catch (e) {
    return chosen;
  }
}

/**
 * TV Show Recommendation Engine (similar to movie but for TV)
 */
async function evaluateTVRecommendation(answers) {
  const { animation, feel, energy, seriousness, era, popularity, romance, chaos, character } = answers;

  const params = {
    sort_by: 'popularity.desc',
    'vote_count.gte': '50',
    'vote_average.gte': '5.5'
  };

  // Animation filter for TV
  if (animation === 'animated') {
    params.with_genres = GENRE_MAP.Animation;
  } else if (animation === 'live_action') {
    params.without_genres = GENRE_MAP.Animation;
  }

  // Era filter for TV
  const currentYear = new Date().getFullYear();
  if (era === 'recent') {
    params['first_air_date.gte'] = '2020-01-01';
    params['first_air_date.lte'] = `${currentYear}-12-31`;
  } else if (era === '2010s') {
    params['first_air_date.gte'] = '2010-01-01';
    params['first_air_date.lte'] = '2019-12-31';
  } else if (era === '2000s') {
    params['first_air_date.gte'] = '2000-01-01';
    params['first_air_date.lte'] = '2009-12-31';
  } else if (era === 'older') {
    params['first_air_date.lte'] = '1999-12-31';
    params['first_air_date.gte'] = '1970-01-01';
  }

  // Genre hints based on mood (note: TMDB TV doesn't have Horror genre 27; uses Mystery 9648 / Crime 80 / Drama 18)
  let poolGenre = null;
  if (feel === 'scared') poolGenre = `${GENRE_MAP.Mystery},${GENRE_MAP.Crime}`;
  else if (feel === 'laugh') poolGenre = GENRE_MAP.Comedy;
  else if (feel === 'fall_in_love' || romance === 'whole_thing') poolGenre = GENRE_MAP.Romance;
  else if (feel === 'badass') poolGenre = GENRE_MAP.Action;
  else if (feel === 'stressed') poolGenre = `${GENRE_MAP.Mystery},${GENRE_MAP.Crime}`;
  else if (feel === 'think') poolGenre = `${GENRE_MAP.Mystery},${GENRE_MAP.SciFi}`;
  else if (feel === 'feel_something' || seriousness === 'destroy_me') poolGenre = GENRE_MAP.Drama;
  else if (feel === 'warm') poolGenre = `${GENRE_MAP.Comedy},${GENRE_MAP.Family}`;

  if (poolGenre) {
    params.with_genres = poolGenre;
  }

  // Popularity parameters
  if (popularity === 'hidden_gem') {
    params.sort_by = 'vote_average.desc';
    params['vote_count.gte'] = '100';
    params['vote_count.lte'] = '1500';
  } else if (popularity === 'everyone') {
    params.sort_by = 'popularity.desc';
    params['vote_count.gte'] = '300';
  } else if (popularity === 'popular_subtle') {
    params.sort_by = 'vote_average.desc';
    params['vote_count.gte'] = '200';
  }

  // Fetch TV candidates
  let candidates = [];
  try {
    const res1 = await discoverTV({ ...params, page: 1 });
    candidates = candidates.concat(res1.results || []);

    if (candidates.length < 10) {
      const relaxedParams = { ...params };
      relaxedParams['vote_count.gte'] = '20';
      relaxedParams['vote_average.gte'] = '5.0';
      const fallbackRes = await discoverTV({ ...relaxedParams, page: 1 });
      candidates = candidates.concat(fallbackRes.results || []);
    }

    if (candidates.length >= 10 && (popularity === 'surprise' || popularity === 'popular_subtle')) {
      const res2 = await discoverTV({ ...params, page: 2 });
      candidates = candidates.concat(res2.results || []);
    }
  } catch (e) {
    console.warn('TV discover failed, retrying:', e);
    const fallbackParams = { sort_by: 'popularity.desc', page: 1 };
    if (params.with_genres) fallbackParams.with_genres = params.with_genres;
    const fallback = await discoverTV(fallbackParams);
    candidates = fallback.results || [];
  }

  // Filter duplicates
  const seen = new Set();
  candidates = candidates.filter(m => {
    if (!m.id || !m.name || !m.poster_path || seen.has(m.id)) return false;
    seen.add(m.id);
    return true;
  });

  if (candidates.length === 0) {
    throw new Error('No TV shows matched your current combination. Try tweaking your answers!');
  }

  // Score candidates
  const scoredCandidates = candidates.map(show => {
    const score = calculateLocalScore(show, answers);
    return { movie: show, score };
  });

  scoredCandidates.sort((a, b) => b.score - a.score);

  const topSlice = scoredCandidates.slice(0, Math.min(4, scoredCandidates.length));
  const chosenIndex = Math.floor(Math.random() * topSlice.length);
  const chosen = topSlice[chosenIndex].movie;

  // Fetch detailed TV info
  try {
    const fullDetails = await getTVDetails(chosen.id);
    return fullDetails || chosen;
  } catch (e) {
    return chosen;
  }
}

/**
 * Local Scoring Algorithm:
 * Rates a candidate movie based on mood, energy, seriousness, chaos, romance, and character.
 */
function calculateLocalScore(movie, answers) {
  let score = 50; // Base score
  const genres = movie.genre_ids || (movie.genres || []).map(g => g.id);
  const overview = (movie.overview || '').toLowerCase();
  const title = (movie.title || movie.name || '').toLowerCase();
  const voteAvg = movie.vote_average || 7.0;
  const voteCount = movie.vote_count || 100;

  // Quality bonus
  score += (voteAvg - 6.0) * 8;

  // 1. FEEL MATCHING (Dominant weight so the primary mood is always respected)
  switch (answers.feel) {
    case 'laugh':
      if (genres.includes(GENRE_MAP.Comedy)) score += 60;
      if (genres.includes(GENRE_MAP.Animation)) score += 15;
      if (genres.includes(GENRE_MAP.Horror)) score -= 40;
      break;
    case 'feel_something':
      if (genres.includes(GENRE_MAP.Drama)) score += 60;
      if (overview.includes('loss') || overview.includes('family') || overview.includes('life')) score += 15;
      break;
    case 'fall_in_love':
      if (genres.includes(GENRE_MAP.Romance)) score += 70;
      if (genres.includes(GENRE_MAP.Comedy)) score += 15;
      if (genres.includes(GENRE_MAP.War)) score -= 30;
      break;
    case 'stressed':
      if (genres.includes(GENRE_MAP.Thriller)) score += 65;
      if (genres.includes(GENRE_MAP.Crime) || genres.includes(GENRE_MAP.Mystery)) score += 20;
      break;
    case 'think':
      if (genres.includes(GENRE_MAP.Mystery)) score += 40;
      if (genres.includes(GENRE_MAP.SciFi)) score += 40;
      if (overview.includes('secret') || overview.includes('truth') || overview.includes('discover')) score += 15;
      break;
    case 'badass':
      if (genres.includes(GENRE_MAP.Action)) score += 65;
      if (genres.includes(GENRE_MAP.Adventure)) score += 20;
      if (genres.includes(GENRE_MAP.Drama) && !genres.includes(GENRE_MAP.Action)) score -= 15;
      break;
    case 'scared':
      // Strong positive weight for Horror (or Mystery/Thriller in TV)
      if (genres.includes(GENRE_MAP.Horror)) score += 80;
      if (genres.includes(GENRE_MAP.Thriller) || genres.includes(GENRE_MAP.Mystery)) score += 30;
      if (genres.includes(GENRE_MAP.Comedy)) score -= 30;
      break;
    case 'warm':
      if (genres.includes(GENRE_MAP.Family) || genres.includes(GENRE_MAP.Animation)) score += 50;
      if (genres.includes(GENRE_MAP.Comedy)) score += 20;
      if (genres.includes(GENRE_MAP.Horror) || genres.includes(GENRE_MAP.War)) score -= 50;
      break;
  }

  // 2. ENERGY MATCHING
  switch (answers.energy) {
    case 'fast':
      if (genres.includes(GENRE_MAP.Action) || genres.includes(GENRE_MAP.Adventure) || genres.includes(GENRE_MAP.Thriller)) score += 20;
      break;
    case 'slow':
      if (genres.includes(GENRE_MAP.Drama) || genres.includes(GENRE_MAP.Mystery) || genres.includes(GENRE_MAP.History)) score += 20;
      if (genres.includes(GENRE_MAP.Action)) score -= 10;
      break;
    case 'chill':
      if (genres.includes(GENRE_MAP.Comedy) || genres.includes(GENRE_MAP.Documentary) || genres.includes(GENRE_MAP.Animation)) score += 18;
      if (genres.includes(GENRE_MAP.Horror) && answers.feel !== 'scared') score -= 25;
      break;
  }

  // 3. SERIOUSNESS MATCHING
  switch (answers.seriousness) {
    case 'light':
      if (genres.includes(GENRE_MAP.Comedy) || genres.includes(GENRE_MAP.Family)) score += 25;
      if (genres.includes(GENRE_MAP.War) || genres.includes(GENRE_MAP.History)) score -= 25;
      break;
    case 'pretty_serious':
      if (genres.includes(GENRE_MAP.Drama) || genres.includes(GENRE_MAP.History) || genres.includes(GENRE_MAP.Crime)) score += 22;
      break;
    case 'destroy_me':
      if (genres.includes(GENRE_MAP.Drama)) score += 30;
      if (overview.includes('death') || overview.includes('tragedy') || overview.includes('grief') || overview.includes('devastating')) score += 25;
      break;
  }

  // 4. ROMANCE MATCHING
  switch (answers.romance) {
    case 'none':
      if (!genres.includes(GENRE_MAP.Romance)) score += 15;
      else score -= 25;
      break;
    case 'little':
      if (genres.includes(GENRE_MAP.Romance) && (genres.includes(GENRE_MAP.Action) || genres.includes(GENRE_MAP.Comedy))) score += 18;
      break;
    case 'important':
    case 'whole_thing':
      if (genres.includes(GENRE_MAP.Romance)) score += 35;
      else score -= 20;
      break;
  }

  // 5. CHAOS MATCHING
  switch (answers.chaos) {
    case 'peaceful':
      if (genres.includes(GENRE_MAP.Family) || genres.includes(GENRE_MAP.Documentary) || genres.includes(GENRE_MAP.Animation)) score += 20;
      if ((genres.includes(GENRE_MAP.Action) || genres.includes(GENRE_MAP.Horror)) && answers.feel !== 'scared') score -= 30;
      break;
    case 'messy':
      if (genres.includes(GENRE_MAP.Comedy) || genres.includes(GENRE_MAP.Crime)) score += 18;
      if (overview.includes('mistake') || overview.includes('heist') || overview.includes('crazy') || overview.includes('wild')) score += 15;
      break;
    case 'therapy':
      if (genres.includes(GENRE_MAP.Thriller) || genres.includes(GENRE_MAP.Horror) || genres.includes(GENRE_MAP.Drama)) score += 25;
      if (overview.includes('obsession') || overview.includes('psychological') || overview.includes('unravel') || overview.includes('dark')) score += 20;
      break;
  }

  // 6. CHARACTER MATCHING
  switch (answers.character) {
    case 'teen':
      if (overview.includes('high school') || overview.includes('teen') || overview.includes('student') || overview.includes('young') || genres.includes(GENRE_MAP.Animation)) score += 22;
      break;
    case 'older':
      if (overview.includes('veteran') || overview.includes('retired') || overview.includes('father') || overview.includes('mother') || overview.includes('aging')) score += 20;
      break;
    case 'ensemble':
      if (overview.includes('team') || overview.includes('group') || overview.includes('friends') || overview.includes('crew') || overview.includes('family')) score += 20;
      break;
  }

  return score;
}
