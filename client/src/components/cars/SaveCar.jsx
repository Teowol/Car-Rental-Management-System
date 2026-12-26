import { createContext, useContext, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import useApiResource from '../../hooks/useApiResource.js';
import { api } from '../../services/api.js';

const SavedContext = createContext(null);

// One request per catalog or detail page, including all alternative car cards.
export function SaveControls({ children }) {
  const { user } = useAuth();
  const { data, setData, error, refetch } = useApiResource(user ? '/saved-cars/ids' : null);
  const ids = useMemo(() => new Set(data?.ids), [data]);
  async function save(carId) {
    try { await api.post('/saved-cars', { carId }); }
    catch (failure) {
      // Another tab may have saved this car since we loaded the page.
      if (failure.response?.data?.error?.code !== 'ALREADY_SAVED') throw failure;
    }
    setData(current => current && { ids: [...current.ids, carId] });
  }
  return <SavedContext.Provider value={data ? { ids, save } : null}>
    {error && <p role="alert">Unable to load saved cars. <button className="nav-button" onClick={refetch}>Try again</button></p>}
    {children}
  </SavedContext.Provider>;
}

export default function SaveCar({ car, compact = false }) {
  const saved = useContext(SavedContext);
  const { user, loading } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!user && !loading && !compact) return <a className="save-login" href={'#/login?next=' + encodeURIComponent(window.location.hash)}>Sign in to save this car</a>;
  if (!saved) return null;
  const active = saved.ids.has(car.id);
  const label = active ? 'View saved cars' : 'Save ' + car.brand + ' ' + car.model;
  const icon = <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
    <path d="M5 4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17l-7-4.5L5 21Z" />
  </svg>;
  async function submit() {
    setBusy(true); setError('');
    try { await saved.save(car.id); }
    catch { setError('Could not save. Try again.'); }
    finally { setBusy(false); }
  }
  return <div className={compact ? 'save-control compact' : 'save-control'}>
    {active ? <a href="#/saved" title={label} aria-label={label}>{icon}{!compact && 'Saved · View list'}</a>
      : <button type="button" title={label} aria-label={label} onClick={submit} disabled={busy}>{icon}{!compact && (busy ? 'Saving…' : 'Save car')}</button>}
    {error && <span role="alert">{error}</span>}
  </div>;
}
