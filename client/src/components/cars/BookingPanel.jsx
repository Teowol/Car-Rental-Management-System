import { useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { api } from '../../services/api.js';
import { price } from '../../utils/cars.js';
import useApiResource from '../../hooks/useApiResource.js';

export default function BookingPanel({ quote, onBooked, onConflict, onPriceChanged, onBusyChange }) {
  const { user, loading } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const loyalty = useApiResource(user ? '/loyalty/mine' : null, { pageSize: 1 });
  const [points, setPoints] = useState('');
  const balance = BigInt(loyalty.data?.balance ?? '0');
  const [whole, fraction] = quote.totalAmount.split('.');
  const max = balance < 0n ? 0n : balance < BigInt(whole) ? balance : BigInt(whole);
  const valid = /^\d{0,18}$/.test(points) && BigInt(points) <= max;
  const used = valid ? BigInt(points) : 0n;
  const total = (BigInt(whole) - used).toString() + '.' + fraction;
  const returnTo = `#/cars/${quote.carId}?${new URLSearchParams({ startDate: quote.startDate, endDate: quote.endDate })}`;
  async function book() {
    if (inFlight.current || !valid) return;
    inFlight.current = true; setBusy(true); onBusyChange(true); setError('');
    try {
      const { data } = await api.post('/reservations', { carId: quote.carId, startDate: quote.startDate, endDate: quote.endDate, expectedDailyPrice: quote.dailyPrice, pointsToUse: used.toString() });
      onBooked(data.reservation);
    } catch (failure) {
      const data = failure.response?.data;
      if (data?.error?.code === 'CAR_UNAVAILABLE') onConflict(data.alternatives);
      else {
        setError(data?.error?.message || 'Unable to confirm the result. Check My bookings before trying again.');
        if (data?.error?.code === 'PRICE_CHANGED' && data.quote) onPriceChanged(data.quote);
        if (data?.error?.code === 'INSUFFICIENT_POINTS') { setPoints(''); loyalty.refetch(); }
      }
    } finally { inFlight.current = false; setBusy(false); onBusyChange(false); }
  }
  return <div className="booking-panel"><h3>Review your reservation</h3>
    <p>{quote.rentalDays} {quote.rentalDays === 1 ? 'day' : 'days'} × {price(quote.dailyPrice)} per day</p>
    {user && <fieldset className="redeem" disabled={busy}>
      <legend>Loyalty points</legend>
      {loyalty.loading ? <p role="status">Checking your balance…</p> : loyalty.error ?
        <p role="alert">Points unavailable. <button className="nav-button" onClick={loyalty.refetch}>Retry</button></p> : <>
        <p>Balance: <strong>{balance.toString()}</strong> · 1 point = 1 TRY off</p>
        {max > 0n && <>
          <div className="redeem-controls">
            <label>Points to use<input inputMode="numeric" maxLength={18} placeholder="0" value={points} aria-invalid={!valid}
              onChange={event => setPoints(event.target.value)} /></label>
            <button className="nav-button" onClick={() => setPoints(max.toString())}>Use {max.toString()} points</button>
            {points && <button className="nav-button" onClick={() => setPoints('')}>Clear</button>}
          </div>
          {!valid && <p role="alert">Enter a whole number between 0 and {max.toString()}.</p>}
          <p>Points are deducted when you book and returned on cancellation or refund.</p>
        </>}
      </>}
    </fieldset>}
    {used > 0n && <p>Subtotal: {price(quote.totalAmount)} · Points discount: −{price(used.toString())}</p>}
    <p className="booking-total" aria-live="polite">Total: <strong>{price(total)}</strong></p>
    <p>Creating a reservation holds these dates until cancellation. No payment is collected here. You can cancel before the pickup day.</p>
    {error && <p role="alert">{error} <a href="#/bookings">My bookings</a></p>}
    {loading ? <p role="status">Checking your session…</p> : user ? <button className="primary-button" onClick={book} disabled={busy || !valid || loyalty.loading}>{busy ? 'Creating reservation…' : 'Create reservation'}</button> : <a className="primary-button" href={`#/login?next=${encodeURIComponent(returnTo)}`}>Sign in to book</a>}
  </div>;
}
