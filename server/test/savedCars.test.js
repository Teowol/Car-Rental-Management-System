import { test } from 'node:test';
import assert from 'node:assert/strict';
import { savedCarId, savedFilters, savedNote } from '../src/services/savedCars.js';

test('saved cars use a numeric vehicle ID and reject owner overrides', () => {
  assert.equal(savedCarId({ carId: 42 }), 42);
  for (const body of [{}, { carId: 0 }, { carId: 1.4 }, { carId: '1' }, { carId: 1, userId: 2 }]) {
    assert.throws(() => savedCarId(body), { status: 400 });
  }
});

test('notes can be cleared, trimmed or saved with Turkish text', () => {
  assert.equal(savedNote({ note: '  İzmir 🚗  ' }), 'İzmir 🚗');
  assert.equal(savedNote({ note: '  ' }), '');
  assert.equal(savedNote({ note: 'a'.repeat(300) }).length, 300);
  for (const note of [null, 1, 'a'.repeat(301), '\0']) {
    assert.throws(() => savedNote({ note }), { status: 400 });
  }
});

test('empty search lists all, pagination and filter fields are bounded', () => {
  assert.deepEqual(savedFilters({ search: '   ' }), { page: 1, pageSize: 10, search: '' });
  for (const query of [{ page: '0' }, { pageSize: '99' }, { search: ['a', 'b'] }, { search: 'x'.repeat(101) }, { userId: '2' }]) {
    assert.throws(() => savedFilters(query), { status: 400 });
  }
});
