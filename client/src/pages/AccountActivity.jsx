import { useState } from 'react';
import useApiResource from '../hooks/useApiResource.js';
import { price } from '../utils/cars.js';

export default function AccountActivity({ loyalty = false }) {
  const [page, setPage] = useState(1);
  const { data: result, error, loading, refetch } = useApiResource(loyalty ? '/loyalty/mine' : '/payments/mine', { page, pageSize: 10 }, 'Unable to load your activity.');
  return <section className="bookings-page"><p className="eyebrow">YOUR SMARTRENT ACCOUNT</p><h1>{loyalty ? 'Loyalty points' : 'My payments'}</h1>
    <p>{loyalty ? 'Earn 1 point per 100 TRY on paid rentals, once completed on or after the return date. Refunds reverse the earned points. Use whole points at booking for 1 TRY off per point. Cancelled or refunded bookings return used points.' : 'All payments and refunds shown here are simulated. No real money is charged. Payment attempts are made from My bookings.'}</p>
    {loading ? <p role="status">Loading activity…</p> : error ? <div className="state-panel" role="alert"><p>{error}</p><button onClick={refetch}>Try again</button></div> : result && <>
      {loyalty && <div className="loyalty-balance" role="status"><span> {BigInt(result.balance) < 0n ? 'Balance after refunds' : 'Available points'}</span><strong>{BigInt(result.balance).toLocaleString('en-GB')}</strong></div>}
      {result.items.length ? <div className="booking-list">{result.items.map(item => <article className="booking-record activity-record" key={item.id}>
        <div><p className="eyebrow">RESERVATION #{item.reservationId}</p><h2>{loyalty ? ({ earned: 'Rental points earned', reversed: 'Earnings reversed', redeemed: 'Booking discount', returned: 'Used points returned' })[item.reason] : item.carName}</h2>
          <p>{loyalty ? item.createdAt : `Payment reference #${item.id}`}</p>
        </div><div>{loyalty ? <p className="points-delta">{BigInt(item.pointsDelta) >= 0n ? '+' : ''}{BigInt(item.pointsDelta).toLocaleString('en-GB')} points</p> : <><p className="booking-total">{price(item.amount)}</p><p className={`booking-status status-${item.status}`}>{item.status}</p><p>{item.methodLabel} · {item.attemptCount} {item.attemptCount === 1 ? 'attempt' : 'attempts'}</p><p>Reservation: {item.reservationStatus}</p>{item.paidAt && <p>Paid: {item.paidAt}</p>}{item.refundedAt && <p>Refunded: {item.refundedAt}</p>}</>}</div>
      </article>)}</div> : <div className="state-panel"><h2>{loyalty ? 'No points activity yet' : 'No payments yet'}</h2><a href="#/bookings">View my bookings</a></div>}
      {result.total > result.pageSize && <nav className="pagination" aria-label="Activity pages"><button disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} / {Math.ceil(result.total / result.pageSize)}</span><button disabled={page * result.pageSize >= result.total} onClick={() => setPage(page + 1)}>Next</button></nav>}
    </>}
  </section>;
}
