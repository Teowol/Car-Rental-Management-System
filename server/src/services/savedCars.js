import { invalid, parseId, toCar, fields } from './cars.js';
import { authError, validateBody } from './auth.js';
import { parsePages } from './reservations.js';

export function savedFilters({ search = '', ...pagination }) {
  if (typeof search !== 'string' || search.length > 100) throw invalid('Search must be 100 characters or fewer.');
  return { ...parsePages(pagination), search: search.trim() };
}

export function savedCarId(body) {
  validateBody(body, ['carId']);
  if (!Number.isInteger(body.carId)) throw invalid('Enter a numeric car ID.');
  return parseId(String(body.carId));
}

export function savedNote(body) {
  validateBody(body, ['note']);
  if (typeof body.note !== 'string' || body.note.length > 300 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(body.note)) {
    throw invalid('Enter a note of up to 300 characters.');
  }
  return body.note.trim();
}

export async function savedIds(database, userId) {
  const [rows] = await database.execute('SELECT car_id FROM saved_cars WHERE user_id = ?', [userId]);
  return rows.map(row => row.car_id);
}

export async function listSaved(database, userId, { search, page, pageSize }) {
  let from = 'FROM saved_cars s JOIN cars c ON c.id = s.car_id WHERE s.user_id = ?';
  const args = [userId];
  if (search) {
    from += " AND ((c.status <> 'inactive' AND LOCATE(?, CONCAT(c.brand, ' ', c.model)) > 0) OR LOCATE(?, s.note) > 0)";
    args.push(search, search);
  }
  const [[count]] = await database.execute(`SELECT COUNT(*) AS total ${from}`, args);
  const [rows] = await database.execute(
    `SELECT ${fields}, s.note ${from} ORDER BY s.saved_at DESC, s.car_id DESC LIMIT ? OFFSET ?`,
    [...args, String(pageSize), String((page - 1) * pageSize)]
  );
  const items = rows.map(row => ({
    car: row.status === 'inactive' ? { id: row.id, status: 'inactive' } : toCar(row),
    note: row.note
  }));
  return { items, page, pageSize, total: count.total };
}

export async function saveCar(database, userId, carId) {
  try {
    const [result] = await database.execute(
      "INSERT INTO saved_cars (user_id, car_id) SELECT ?, id FROM cars WHERE id = ? AND status <> 'inactive'",
      [userId, carId]
    );
    if (!result.affectedRows) throw authError(404, 'CAR_NOT_FOUND', 'Car not found.');
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') throw authError(409, 'ALREADY_SAVED', 'This car is already saved.');
    throw error;
  }
}

function checkSaved(result) {
  if (!result.affectedRows) throw authError(404, 'NOT_SAVED', 'Saved car not found.');
}

export async function updateNote(database, userId, carId, note) {
  const [result] = await database.execute('UPDATE saved_cars SET note = ? WHERE user_id = ? AND car_id = ?', [note, userId, carId]);
  checkSaved(result);
}

export async function removeSaved(database, userId, carId) {
  const [result] = await database.execute('DELETE FROM saved_cars WHERE user_id = ? AND car_id = ?', [userId, carId]);
  checkSaved(result);
}
