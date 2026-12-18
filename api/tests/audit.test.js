const request = require('supertest');
const { app, startDb, stopDb, buildFixture, login } = require('./helpers');
const { AuditLog } = require('../src/models');

beforeAll(startDb);
afterAll(stopDb);
beforeEach(buildFixture);

const auth = (token) => ({ Authorization: `Bearer ${token}` });

describe("Journal d'audit", () => {
  test('un modérateur ne peut pas consulter le journal (403)', async () => {
    const token = await login('modo@test.tn');
    const res = await request(app).get('/api/audit').set(auth(token));
    expect(res.status).toBe(403);
  });

  test("l'administrateur consulte le journal, du plus récent au plus ancien", async () => {
    await login('modo@test.tn');
    const token = await login('admin@test.tn');
    const res = await request(app).get('/api/audit').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.items[0].actorName).toBe('Admin');
  });

  test("aucune route de l'API ne permet de modifier ou supprimer une entrée", async () => {
    const token = await login('admin@test.tn');
    const entry = await AuditLog.findOne().lean();
    for (const method of ['put', 'patch', 'delete']) {
      // eslint-disable-next-line no-await-in-loop
      const res = await request(app)[method](`/api/audit/${entry._id}`).set(auth(token)).send({ motive: 'x' });
      expect(res.status).toBe(404);
    }
    expect(await AuditLog.countDocuments()).toBe(1);
  });

  test('le modèle refuse aussi toute modification ou suppression', async () => {
    await login('admin@test.tn');
    const entry = await AuditLog.findOne();
    await expect(AuditLog.updateOne({ _id: entry._id }, { actorName: 'Pirate' })).rejects.toThrow();
    await expect(AuditLog.deleteMany({})).rejects.toThrow();
    entry.actorName = 'Pirate';
    await expect(entry.save()).rejects.toThrow();
    expect((await AuditLog.findById(entry._id)).actorName).toBe('Admin');
  });
});
