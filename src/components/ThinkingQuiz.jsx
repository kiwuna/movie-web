import React, { useEffect, useRef, useState } from 'react';
import { imageUrl } from '../services/tmdb';
import { evaluateRecommendation } from '../services/recommendation';
import { WAI_QUESTIONS } from '../data/waiQuestions';

const feelLabels = { laugh: 'craving laughs', feel_something: 'ready to feel moved', fall_in_love: 'seeking romance', stressed: 'hunting thrill & suspense', think: 'ready to engage your mind', badass: 'looking for high octane adrenaline', scared: 'ready for dark chills', warm: 'looking for comfort warmth' };
const chaosLabels = { peaceful: 'peaceful vibes', some_drama: 'grounded drama', messy: 'messy entanglements', therapy: 'full unhinged chaos' };

export default function ThinkingQuiz({ open, onClose }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [phase, setPhase] = useState('question');
  const [thinkingText, setThinkingText] = useState(0);
  const [movie, setMovie] = useState(null);
  const [error, setError] = useState('');
  const [trailerOpen, setTrailerOpen] = useState(false);
  const answerTimer = useRef(null);
  const tv = answers.media_type === 'tv';
  const questions = tv ? WAI_QUESTIONS.filter(question => question.id !== 'runtime') : WAI_QUESTIONS;
  const question = questions[step];
  const trailer = movie && ((movie.videos?.results || []).find(video => video.site === 'YouTube' && video.type === 'Trailer' && video.official)
    || (movie.videos?.results || []).find(video => video.site === 'YouTube' && (video.type === 'Trailer' || video.type === 'Teaser')));

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const keydown = event => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', keydown);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', keydown); window.clearTimeout(answerTimer.current); };
  }, [open, onClose]);

  const reset = () => { window.clearTimeout(answerTimer.current); setStep(0); setAnswers({}); setMovie(null); setError(''); setPhase('question'); setTrailerOpen(false); };
  const back = () => { if (step > 0) setStep(current => tv && questions[current - 1]?.id === 'runtime' ? current - 2 : current - 1); };
  const choose = value => {
    if (!question || phase !== 'question') return;
    const nextAnswers = { ...answers, [question.id]: value };
    setAnswers(nextAnswers);
    answerTimer.current = window.setTimeout(() => {
      if (step < (nextAnswers.media_type === 'tv' ? WAI_QUESTIONS.length - 2 : WAI_QUESTIONS.length - 1)) setStep(current => current + 1);
      else findMatch(nextAnswers);
    }, 180);
  };
  const findMatch = async selectedAnswers => {
    setPhase('thinking'); setThinkingText(0); setError('');
    const labels = [
      ['Reading your mood...', 'Connecting feelings with our TMDB database...'],
      ['Filtering the vibes...', 'Weighing pacing, era, and intensity score...'],
      ["Okay... I think I know what you're looking for.", 'Finding your movie...'],
    ];
    let current = 0;
    const interval = window.setInterval(() => { current += 1; if (current < labels.length) setThinkingText(current); else window.clearInterval(interval); }, 900);
    try {
      const [result] = await Promise.all([evaluateRecommendation(selectedAnswers), new Promise(resolve => window.setTimeout(resolve, 2600))]);
      window.clearInterval(interval); setMovie(result); setTrailerOpen(false); setPhase('result');
    } catch (fetchError) {
      window.clearInterval(interval); console.error('Error finding recommendation:', fetchError); setError(fetchError.message || 'Could not find a movie. Please try again.'); setPhase('error');
    }
  };

  const close = () => { setTrailerOpen(false); onClose(); };
  const stepsVisible = phase === 'question';
  const isTV = !!movie?.name;
  const title = movie?.title || movie?.name || '—';
  const year = (movie?.release_date || movie?.first_air_date || '').slice(0, 4) || '—';
  const runtime = movie?.runtime ? `${movie.runtime} min` : movie?.number_of_seasons ? `${movie.number_of_seasons} Seasons` : '';

  return <div id="wai-modal" className={`wai-modal-overlay${open ? ' open' : ''}`} role="dialog" aria-modal="true" aria-label="What Are You Thinking?" onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <div className="wai-modal-container" id="wai-container">
      <div className="wai-topbar"><div className="wai-topbar-title"><span className="wai-badge"><span className="wai-badge-dot" />What Are You Thinking?</span></div><button className="wai-close-btn" id="wai-close" aria-label="Close interactive quiz" onClick={close}>✕</button></div>
      <div className="wai-progress-bar-wrap"><div className="wai-progress-bar-fill" id="wai-progress-fill" style={{ width: phase === 'thinking' ? '100%' : `${((step + 1) / questions.length) * 100}%` }} /></div>
      <div className="wai-step-indicator" id="wai-step-indicator" style={{ display: stepsVisible ? 'flex' : 'none' }}><span id="wai-step-label">Question {step + 1} of {questions.length}</span><div className="wai-step-dots" id="wai-step-dots">{questions.map((_, index) => <span key={index} className={`wai-step-pip${index === step ? ' active' : index < step ? ' passed' : ''}`} />)}</div></div>
      <div className="wai-body" id="wai-body">
        {phase === 'question' && question && <div className="wai-question-view"><div className="wai-question-header"><h3 className="wai-question-title">{question.title}</h3><p className="wai-question-subtitle">{question.subtitle}</p></div><div className={`wai-options-grid${question.options.length >= 6 ? ' cols-3' : ''}`}>{question.options.map(option => <button type="button" key={option.id} className={`wai-option-card${answers[question.id] === option.id ? ' selected' : ''}`} onClick={() => choose(option.id)}><div className="wai-option-content"><span className="wai-option-label">{option.label}</span><span className="wai-option-desc">{option.desc}</span></div></button>)}</div><div className="wai-actions-bar"><button type="button" className="wai-btn-back" disabled={step === 0} onClick={back}>← Previous</button><span className="wai-keyboard-hint">Select an answer to proceed</span></div></div>}
        {phase === 'thinking' && <div className="wai-thinking-view"><div className="wai-thinking-orb-wrap"><div className="wai-thinking-ring" /><div className="wai-thinking-orb" /></div><h3 className="wai-thinking-phrase">{[['Reading your mood...', 'Connecting feelings with our TMDB database...'], ['Filtering the vibes...', 'Weighing pacing, era, and intensity score...'], ["Okay... I think I know what you're looking for.", 'Finding your movie...']][thinkingText][0]}</h3><p className="wai-thinking-sub">{[['Reading your mood...', 'Connecting feelings with our TMDB database...'], ['Filtering the vibes...', 'Weighing pacing, era, and intensity score...'], ["Okay... I think I know what you're looking for.", 'Finding your movie...']][thinkingText][1]}</p></div>}
        {phase === 'error' && <div className="wai-thinking-view"><h3 className="wai-thinking-phrase" style={{ color: '#ff7878' }}>Oops!</h3><p className="wai-thinking-sub">{error}</p><div className="wai-result-actions" style={{ marginTop: 24 }}><button className="button primary" onClick={reset}>Try again</button></div></div>}
        {phase === 'result' && movie && <div className="wai-result-view"><div className="wai-result-hero"><div className="wai-result-backdrop" style={{ backgroundImage: `url('${imageUrl(movie.backdrop_path, 'original')}')` }} /><div className="wai-result-content"><div className="wai-result-poster-wrap"><img className="wai-result-poster" src={imageUrl(movie.poster_path, 'w500')} alt={`${title} poster`} /></div><div className="wai-result-info"><div className="wai-result-tagline">Zanora's Perfect Match</div><h2 className="wai-result-title">{title}</h2><div className="wai-result-meta"><span className="wai-result-meta-item">{year}</span><span className="wai-result-meta-item wai-result-rating">{(movie.vote_average || 0).toFixed(1)}</span>{runtime && <span className="wai-result-meta-item">{runtime}</span>}</div><div className="wai-result-genres">{(movie.genres || []).map(genre => <span className="wai-result-genre-tag" key={genre.id}>{genre.name}</span>)}</div><div className="wai-match-reasons"><span>Picked for you: You're {feelLabels[answers.feel] || 'your mood'} with {chaosLabels[answers.chaos] || 'your vibe'}.</span></div><p className="wai-result-overview">{movie.overview || 'No synopsis available.'}</p></div></div></div><div className={`wai-trailer-box${trailerOpen ? ' show' : ''}`}>{trailerOpen && trailer && <iframe src={`https://www.youtube-nocookie.com/embed/${trailer.key}?autoplay=1`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />}</div><div className="wai-result-actions">{trailer ? <button className="button secondary" type="button" onClick={() => setTrailerOpen(value => !value)}>{trailerOpen ? 'Hide trailer' : '▶ Watch trailer'}</button> : <a className="button secondary" href={`/details?id=${movie.id}&type=${isTV ? 'tv' : 'movie'}#preview`}>Watch trailer</a>}<a className="button primary" href={`/details?id=${movie.id}&type=${isTV ? 'tv' : 'movie'}`}>View {isTV ? 'show' : 'movie'} →</a><button className="button wai-btn-try-again" type="button" onClick={reset}>Try again</button></div></div>}
      </div>
    </div>
  </div>;
}
