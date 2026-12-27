import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { pool } from '../src/config/db.js';
import { businessToday } from '../src/services/availability.js';
import { parseBooking, createReservation, cancelReservation } from '../src/services/reservations.js';
import { loyaltySummary, simulatePayment, refundPayment, completeRental } from '../src/services/payments.js';

test('only whole point strings are accepted', () => {
  const booking = { carId: 1, startDate: '2099-01-01', endDate: '2099-01-02' };
  assert.equal(parseBooking(booking).pointsToUse, '0');
  for (const pointsToUse of ['1.25', '-1', 3, null, '1e3', '']) {
    assert.throws(() => parseBooking({ ...booking, pointsToUse }), { status: 400 });
  }
});

// Run on an isolated migrated database. Each test owns its fixtures.
test('concurrent redemption, payment retry, cancellation, completion and refund', {
  skip: process.env.NODE_ENV !== 'test'
}, async t => {
  const [user] = await pool.execute("INSERT INTO users (email, full_name, password_hash) VALUES (?, 'Points Test', 'disabled')", [randomUUID() + '@example.test']);
  const uid = user.insertId;
  const cars = [];
  t.after(async () => {
    try {
      await pool.execute('DELETE FROM reservations WHERE user_id = ?', [uid]);
      for (const id of cars) await pool.execute('DELETE FROM cars WHERE id = ?', [id]);
      await pool.execute('DELETE FROM users WHERE id = ?', [uid]);
    } finally { await pool.end(); }
  });
  for (const price of ['200.50', '200.50', '10.00']) {
    const [car] = await pool.execute(`INSERT INTO cars (vehicle_code,brand,model,category,seats,transmission,fuel_type,daily_price)
      VALUES (?, 'Test', 'Test', 'economy', 5, 'manual', 'petrol', ?)`, [randomUUID().slice(0, 24), price]);
    cars.push(car.insertId);
  }
  const [old] = await pool.execute("INSERT INTO reservations (user_id,car_id,start_date,end_date,status) VALUES (?,?,'2000-01-01','2000-01-02','completed')", [uid,cars[0]]);
  await pool.execute("INSERT INTO loyalty_transactions (reservation_id,points_delta,reason) VALUES (?,20,'earned')", [old.insertId]);
  const balance = async () => (await loyaltySummary(pool, uid, { page: 1, pageSize: 20 })).balance;
  const date = days => new Date(Date.parse(businessToday()) + days * 86400000).toISOString().slice(0, 10);
  const book = (carId, pointsToUse) => createReservation(pool, uid, { carId, startDate: date(3), endDate: date(4), pointsToUse });
  await assert.rejects(book(cars[2], '11'), { status: 400 });
  const results = await Promise.allSettled(cars.slice(0, 2).map(id => book(id, '15')));
  assert.equal(results.filter(x => x.status === 'fulfilled').length, 1);
  assert.equal(results.find(x => x.status === 'rejected').reason.code, 'INSUFFICIENT_POINTS');
  const booking = results.find(x => x.status === 'fulfilled').value;
  assert.equal(booking.pricing.totalAmount, '185.50');
  assert.equal(booking.pricing.pointsUsed, '15');
  assert.equal(await balance(), '5');
  const pay = (reservationId, outcome) => simulatePayment(pool, uid, { reservationId, requestId: randomUUID(), outcome });
  await pay(booking.id, 'failed');
  assert.equal((await pay(booking.id, 'paid')).payment.amount, '185.50');
  await cancelReservation(pool, uid, booking.id);
  await cancelReservation(pool, uid, booking.id);
  assert.equal(await balance(), '20');
  const free = await book(cars[2], '10');
  assert.equal(free.pricing.totalAmount, '0.00');
  await cancelReservation(pool, uid, free.id);
  assert.equal(await balance(), '20');
  const next = await book(cars[0], '15');
  const { payment } = await pay(next.id, 'paid');
  await pool.execute('UPDATE reservations SET start_date=?,end_date=? WHERE id=?', [date(-2),date(-1),next.id]);
  await completeRental(pool, uid, next.id);
  assert.equal(await balance(), '6');
  await refundPayment(pool, payment.id);
  await refundPayment(pool, payment.id);
  assert.equal(await balance(), '20');
});
