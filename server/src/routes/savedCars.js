import { Router } from 'express';
import { requireAuth, requireTrustedWrite, validateBody } from '../services/auth.js';
import { parseId } from '../services/cars.js';
import { listSaved, savedIds, saveCar, updateNote, removeSaved, savedFilters, savedCarId, savedNote } from '../services/savedCars.js';

export function savedCarsRouter(database) {
  const router = Router();
  router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  router.use(requireTrustedWrite, requireAuth(database));
  router.get('/', async (req, res) => {
    res.json(await listSaved(database, req.user.id, savedFilters(req.query)));
  });
  router.get('/ids', async (req, res) => {
    validateBody(req.query, []);
    res.json({ ids: await savedIds(database, req.user.id) });
  });
  router.post('/', async (req, res) => {
    const carId = savedCarId(req.body);
    await saveCar(database, req.user.id, carId);
    res.status(201).json({ carId, note: '' });
  });
  router.patch('/:carId', async (req, res) => {
    const carId = parseId(req.params.carId);
    const note = savedNote(req.body);
    await updateNote(database, req.user.id, carId, note);
    res.json({ carId, note });
  });
  router.delete('/:carId', async (req, res) => {
    validateBody(req.body, []);
    await removeSaved(database, req.user.id, parseId(req.params.carId));
    res.status(204).end();
  });
  return router;
}
