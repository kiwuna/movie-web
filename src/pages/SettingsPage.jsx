import React, { useState } from 'react';
import { useToast } from '../components/SiteChrome';
import { DOWNLOAD_SOURCES, getDefaultDownloadSource, saveDefaultDownloadSource } from '../services/playback';
import { useSeo } from '../services/seo';

const presets = [
  ['#B9E8EA', 'Light Blue'], ['#FF6B6B', 'Red'], ['#64748B', 'Slate'], ['#F1F5F9', 'White'],
  ['#FFBF00', 'Amber'], ['#D4AF78', 'Champagne'], ['#8B5CF6', 'Purple'], ['#FCBAD3', 'Pink'],
];
const players = [['vidsrc', 'VidSrc'], ['vidrock', 'VidRock'], ['vidup', 'VidUp'], ['viduki', 'Viduki'], ['vidstuck', 'VidStuck'], ['vidfast', 'VidFast'], ['vidnest', 'VidNest'], ['vidapi', 'VidApi']];
const themes = [['oled', 'OLED'], ['black', 'Black'], ['deep-blue', 'Deep Blue'], ['pearl', 'Pearl']];
const boolDefault = (key, fallback = false) => localStorage.getItem(key) == null ? fallback : localStorage.getItem(key) === 'true';

export default function SettingsPage() {
  const toast = useToast();
  const [accent, setAccent] = useState(localStorage.getItem('accentColor') || '#B9E8EA');
  const [theme, setTheme] = useState((() => { const saved = localStorage.getItem('theme'); return saved === 'dark' ? 'oled' : saved || 'oled'; })());
  const [compactMode, setCompactMode] = useState(boolDefault('compactMode'));
  const [showHistory, setShowHistory] = useState(boolDefault('showHistoryOnHome', true));
  const [player, setPlayer] = useState(localStorage.getItem('default_player') || 'vidsrc');
  const [downloadSource, setDownloadSource] = useState(getDefaultDownloadSource());
  const [disableClips, setDisableClips] = useState(boolDefault('disableClips'));
  const [disableCategories, setDisableCategories] = useState(boolDefault('disableCategories'));
  const [useCoreIcon, setUseCoreIcon] = useState(boolDefault('useCoreIcon'));
  const [accentBrand, setAccentBrand] = useState(boolDefault('accentBrand'));
  const [accentNav, setAccentNav] = useState(boolDefault('accentNav'));
  const [showNotice, setShowNotice] = useState(boolDefault('showAdblockNotice', true));
  useSeo({
    title: 'Settings — Zanora',
    description: 'Customize your Zanora experience.',
    canonical: '/settings',
    robots: 'noindex, follow',
  });
  const [customAccent, setCustomAccent] = useState(!presets.some(([value]) => value.toLowerCase() === (localStorage.getItem('accentColor') || '#B9E8EA').toLowerCase()));

  const persistBoolean = (key, setter, reload = false) => event => {
    const value = event.target.checked;
    setter(value);
    localStorage.setItem(key, String(value));
    if (reload) window.setTimeout(() => location.reload(), 100);
  };
  const applyAccent = value => {
    setAccent(value);
    localStorage.setItem('accentColor', value);
    document.documentElement.style.setProperty('--accent', value);
  };
  const applyTheme = value => {
    setTheme(value);
    localStorage.setItem('theme', value);
    document.documentElement.dataset.theme = value;
  };
  const deleteUserData = () => {
    if (!window.confirm('Delete watch history and viewing progress? Your settings will be kept.')) return;
    try {
      const keys = Object.keys(localStorage).filter(key => key === 'zanora_watched_history' || key === 'zanora_watchlist' || key.startsWith('progress_') || key.startsWith('tv_state_'));
      keys.forEach(key => { localStorage.removeItem(key); sessionStorage.removeItem(key); });
      sessionStorage.clear();
      window.dispatchEvent(new Event('zanora:storage'));
      toast('User data deleted. Settings were kept.');
    } catch { toast('Failed to delete user data'); }
  };
  const deleteAllData = () => {
    if (!window.confirm('Delete ALL data? This resets history, progress, and all settings. This cannot be undone.')) return;
    try {
      localStorage.clear();
      sessionStorage.clear();
      window.dispatchEvent(new Event('zanora:storage'));
      toast('All data deleted. Reloading...');
      window.setTimeout(() => location.reload(), 800);
    } catch { toast('Failed to delete data'); }
  };

  return <main className="catalog-page">
    <p className="eyebrow">Preferences</p><h1>Settings</h1><p className="intro">Customize your Zanora experience.</p>
    <section className="settings-section"><h2>Appearance</h2><div className="setting-item"><label htmlFor="accentColor">Accent Color</label><select className="filter-select" id="accentColor" value={customAccent ? 'custom' : accent} onChange={event => { if (event.target.value === 'custom') setCustomAccent(true); else { applyAccent(event.target.value); setCustomAccent(false); } }}><>{presets.map(([value, label]) => <option value={value} key={value}>{label}</option>)}<option value="custom">Custom…</option></></select><input type="color" id="accentColorPicker" className="accent-color-picker" hidden={!customAccent} value={/^#[0-9a-fA-F]{6}$/.test(accent) ? accent : '#B9E8EA'} onInput={event => applyAccent(event.target.value)} /></div><div className="setting-item"><label htmlFor="theme">Theme</label><select className="filter-select" id="theme" value={theme} onChange={event => applyTheme(event.target.value)}>{themes.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></div></section>
    <section className="settings-section"><h2>Compact Mode</h2><SettingToggle id="compactMode" label="Enable Compact Mode" checked={compactMode} onChange={event => { const value = event.target.checked; setCompactMode(value); localStorage.setItem('compactMode', String(value)); if (value) location.href = '/compact'; else if (location.pathname.replace(/\.html$/, '') === '/compact') location.href = '/home'; }} /></section>
    <section className="settings-section"><h2>Home Page</h2><SettingToggle id="showHistoryOnHome" label="Show History on Home Page" checked={showHistory} onChange={persistBoolean('showHistoryOnHome', setShowHistory)} /></section>
    <section className="settings-section"><h2>Playback</h2><div className="setting-item"><label htmlFor="defaultPlayer">Default Player</label><select className="filter-select" id="defaultPlayer" value={player} onChange={event => { setPlayer(event.target.value); localStorage.setItem('default_player', event.target.value); }}>{players.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></div><div className="setting-item"><label htmlFor="defaultDownloadSource">Default Download Source</label><select className="filter-select" id="defaultDownloadSource" value={downloadSource} onChange={event => { setDownloadSource(event.target.value); saveDefaultDownloadSource(event.target.value); }}>{DOWNLOAD_SOURCES.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></div></section>
    <section className="settings-section"><h2>Navigation Bar Customization</h2><SettingToggle id="disableClips" label="Disable Clips" checked={disableClips} onChange={persistBoolean('disableClips', setDisableClips, true)} /><SettingToggle id="disableCategories" label="Disable Categories" checked={disableCategories} onChange={persistBoolean('disableCategories', setDisableCategories, true)} /><SettingToggle id="useCoreIcon" label="Use Zanora Icon" checked={useCoreIcon} onChange={persistBoolean('useCoreIcon', setUseCoreIcon, true)} /><SettingToggle id="accentBrand" label="Use Accent Color on Zanora Text" checked={accentBrand} onChange={persistBoolean('accentBrand', setAccentBrand, true)} /><SettingToggle id="accentNav" label="Use Accent Color on Nav Bar Buttons" checked={accentNav} onChange={persistBoolean('accentNav', setAccentNav, true)} /></section>
    <section className="settings-section"><h2>Notifications</h2><SettingToggle id="showAdblockNotice" label="Show Ad Blocker Notice" checked={showNotice} onChange={persistBoolean('showAdblockNotice', setShowNotice)} /></section>
    <section className="settings-section"><h2>About</h2><p className="setting-info">This product uses the TMDB API but is not endorsed or certified by TMDB.</p></section>
    <section className="settings-section danger-zone"><h2>Danger Zone</h2><div className="setting-item"><label>Delete Only User Data</label><button className="button danger" id="deleteUserData" onClick={deleteUserData}>Delete</button></div><div className="setting-item"><label>Delete Everything</label><button className="button danger" id="deleteAllData" onClick={deleteAllData}>Delete</button></div></section>
  </main>;
}

function SettingToggle({ id, label, checked, onChange }) {
  return <div className="setting-item"><label htmlFor={id}>{label}</label><input type="checkbox" id={id} checked={checked} onChange={onChange} /></div>;
}
