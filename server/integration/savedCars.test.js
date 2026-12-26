import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { sessionCookie, tokenHash } from '../src/services/auth.js';
import { allowedClientOrigins } from '../src/config/origins.js';

// Use the same connection for fixtures and requests so every test row rolls back.
test('saved cars over HTTP and MySQL', { skip: process.env.NODE_ENV !== 'test' }, async t => {
  const db = await pool.getConnection();
  await db.beginTransaction();
  const server = createApp(db).listen(0, '127.0.0.1');
  t.after(async () => {
    server.close();
    await db.rollback();
    db.release();
    await pool.end();
  });
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api/saved-cars';
  async function account() {
    const token = randomBytes(32).toString('hex');
    const [user] = await db.execute("INSERT INTO users(email, full_name, password_hash) VALUES (?, 'Test', 'disabled')", [randomUUID() + '@example.test']);
    await db.execute('INSERT INTO sessions(token_hash, user_id, expires_at) VALUES (?, ?, UTC_TIMESTAMP() + INTERVAL 1 HOUR)', [tokenHash(token), user.insertId]);
    return sessionCookie + '=' + token;
  }
  async function vehicle(model) {
    const [row] = await db.execute(`INSERT INTO cars(vehicle_code, brand, model, category, seats, transmission, fuel_type, daily_price)
      VALUES (?, 'Test', ?, 'sedan', 5, 'manual', 'petrol', 1200)`, [randomBytes(10).toString('hex'), model]);
    return row.insertId;
  }
  async function request(cookie, method, path, status, body, origin = allowedClientOrigins()[0]) {
    const response = await fetch(base + path, {
      method, headers: { cookie, origin, 'Content-Type': 'application/json', 'X-Requested-With': 'SmartRent' },
      body: JSON.stringify(body)
    });
    const text = await response.text();
    assert.equal(response.status, status, method + ' ' + path + ' ' + text);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    return text && JSON.parse(text);
  }
  const alice = await account(), bob = await account();
  const carId = await vehicle('Atlas'), second = await vehicle('City');
  const url = '/' + carId;
  await request('', 'GET', '', 401);
  await request(alice, 'POST', '', 403, { carId }, 'https://example.invalid');
  await request(alice, 'POST', '', 400, { carId, userId: 123 });
  await request(alice, 'POST', '', 201, { carId });
  await request(alice, 'PATCH', url, 200, { note: "İzmir'de %_ 🚗" });
  await request(alice, 'POST', '', 409, { carId });
  assert.deepEqual((await request(bob, 'GET', '/ids', 200)).ids, []);
  await request(bob, 'PATCH', url, 404, { note: 'overwrite' });
  await request(bob, 'DELETE', url, 404, {});
  await request(bob, 'POST', '', 201, { carId });
  assert.equal((await request(bob, 'GET', '', 200)).items[0].note, '');
  await request(alice, 'POST', '', 201, { carId: second });
  assert.equal((await request(alice, 'GET', '?search=', 200)).total, 2);
  assert.equal((await request(alice, 'GET', '?pageSize=1&page=2', 200)).items[0].car.id, carId);
  assert.equal((await request(alice, 'GET', '?search=atlas', 200)).total, 1);
  const matches = await request(alice, 'GET', '?search=%25_', 200);
  assert.equal(matches.total, 1);
  assert.equal(matches.items[0].note, "İzmir'de %_ 🚗");
  await db.execute("UPDATE cars SET status='inactive' WHERE id=?", [carId]);
  assert.deepEqual((await request(bob, 'GET', '', 200)).items[0].car, { id: carId, status: 'inactive' });
  await request(alice, 'DELETE', url, 204, {});
  await request(alice, 'POST', '', 404, { carId });
  assert.deepEqual((await request(alice, 'GET', '/ids', 200)).ids, [second]);
  assert.deepEqual((await request(bob, 'GET', '/ids', 200)).ids, [carId]);
});
