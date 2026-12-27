import { useEffect, useState } from 'react';
import CarCard from '../components/cars/CarCard.jsx';
import useApiResource from '../hooks/useApiResource.js';
import { api } from '../services/api.js';

function SavedNote({ car, note, onChange }) {
  const [mode, setMode] = useState('view');
  const [draft, setDraft] = useState(note);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const removing = mode === 'remove';
  function close() { setError(''); setMode('view'); }
  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError('');
    const url = '/saved-cars/' + car.id;
    try {
      const response = removing ? await api.delete(url, { data: {} }) : await api.patch(url, { note: draft });
      close();
      onChange(car.id, removing ? null : response.data.note);
    } catch (failure) {
      setError(failure.response?.data?.error?.message || 'Could not save the change. Please try again.');
    } finally { setBusy(false); }
  }
  return <div className="saved-note">
    {car.status === 'maintenance' && <p>Under maintenance</p>}
    {mode === 'view' ? <>
      {note && <p className="note-text">{note}</p>}
      <div className="action-buttons">
        <button className="nav-button" onClick={() => { setDraft(note); setMode('edit'); }}>{note ? 'Edit note' : 'Add note'}</button>
        <button className="text-button" onClick={() => setMode('remove')}>Remove</button>
      </div>
    </> : <form onSubmit={submit}>
      {removing ? <p>Remove this car{note ? ' and its note' : ''} from your list?</p> :
        <label>Private note
          <textarea autoFocus rows={3} maxLength={300} value={draft} disabled={busy} onChange={event => setDraft(event.target.value)} />
          <span>{draft.length} / 300</span>
        </label>}
      {error && <p role="alert">{error}</p>}
      <div className="action-buttons">
        <button className="primary-button" disabled={busy}>{busy ? 'Please wait…' : removing ? 'Confirm removal' : 'Save note'}</button>
        <button className="nav-button" type="button" disabled={busy} onClick={close}>Cancel</button>
      </div>
    </form>}
  </div>;
}

export default function SavedCars() {
  const [input, setInput] = useState('');
  const [query, setQuery] = useState({ search: '', page: 1 });
  const [notice, setNotice] = useState('');
  const { data, loading, error, refetch, setData } = useApiResource('/saved-cars', { ...query, pageSize: 9 }, 'Unable to load saved cars.');
  useEffect(() => {
    if (data && !data.items.length && data.page > 1) {
      setQuery(current => ({ ...current, page: Math.max(1, Math.ceil(data.total / data.pageSize)) }));
    }
  }, [data]);
  function search(value) {
    setNotice(''); setInput(value);
    setQuery({ search: value.trim(), page: 1 });
  }
  function changed(id, note) {
    const removed = note === null;
    setNotice(removed ? 'Car removed from your list.' : 'Note saved.');
    // Recheck filtered matches and pull in the next row after a deletion.
    if (query.search || (removed && data.page * data.pageSize < data.total)) return refetch();
    setData(current => current && ({
      ...current,
      total: current.total - (removed ? 1 : 0),
      items: removed ? current.items.filter(item => item.car.id !== id)
        : current.items.map(item => item.car.id === id ? { ...item, note } : item)
    }));
  }
  return <section className="bookings-page saved-page">
    <p className="eyebrow">YOUR SHORTLIST</p>
    <h1>Saved cars</h1>
    <p>Keep private notes and compare current daily prices. Saving a car does not reserve it.</p>
    <form role="search" className="saved-search" onSubmit={event => { event.preventDefault(); search(input); }}>
      <label>Search by car or note<input type="search" maxLength={100} placeholder="Brand, model or note" value={input} onChange={event => setInput(event.target.value)} /></label>
      <button className="primary-button">Search</button>
      {(input || query.search) && <button type="button" className="nav-button" onClick={() => search('')}>Clear</button>}
    </form>
    {notice && <p role="status">{notice}</p>}
    {loading ? <p role="status">Loading saved cars…</p> : error ?
      <div role="alert" className="state-panel"><p>{error}</p><button onClick={refetch}>Try again</button></div> :
      data.items.length ? <>
        <div className="car-grid">{data.items.map(({ car, note }) => {
          const editor = <SavedNote car={car} note={note} onChange={changed} />;
          return car.status === 'inactive'
            ? <article className="car-card car-body" key={car.id}><h3>Car no longer listed</h3>{editor}</article>
            : <CarCard key={car.id} car={car}>{editor}</CarCard>;
        })}</div>
        {data.total > data.pageSize && <nav className="pagination" aria-label="Saved car pages">
          <button disabled={query.page === 1} onClick={() => setQuery({ ...query, page: query.page - 1 })}>Previous</button>
          <span>Page {query.page} / {Math.ceil(data.total / data.pageSize)}</span>
          <button disabled={query.page * data.pageSize >= data.total} onClick={() => setQuery({ ...query, page: query.page + 1 })}>Next</button>
        </nav>}
      </> : <div className="state-panel">
        {query.search || query.page > 1 ? <><h2>No matching cars</h2><button onClick={() => search('')}>Show all saved cars</button></>
          : <><h2>No saved cars yet</h2><p>Select the bookmark on a car to save it here.</p><a className="back-link" href="#/catalog">Explore cars →</a></>}
      </div>}
  </section>;
}
