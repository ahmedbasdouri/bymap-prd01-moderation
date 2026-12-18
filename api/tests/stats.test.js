const request = require('supertest');
const { app, startDb, stopDb, buildFixture, login } = require('./helpers');

let fx;
beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => { fx = await buildFixture(); });

const auth = (token) => ({ Authorization: `Bearer ${token}` });

test('statistiques : reçus, traités et délai moyen de traitement', async () => {
  const token = await login('admin@test.tn');
  // Le signalement de Sfax a été créé il y a 24 h : décidé maintenant, délai ≈ 24 h
  await request(app)
    .post(`/api/reports/${fx.reports[3]._id}/decision`)
    .set(auth(token))
    .send({ action: 'dismiss', motive: 'Non fondé' });

  const res = await request(app).get('/api/stats').query({ days: 30 }).set(auth(token));
  expect(res.status).toBe(200);
  expect(res.body.totals).toEqual({ received: 4, treated: 1, open: 3 });
  expect(res.body.avgHandlingHours).toBeCloseTo(24, 0);

  const sfaxRows = res.body.daily.filter((d) => d.city === String(fx.cities.sfax._id));
  expect(sfaxRows.reduce((s, d) => s + d.received, 0)).toBe(1);
  expect(sfaxRows.reduce((s, d) => s + d.treated, 0)).toBe(1);
});
