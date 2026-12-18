const request = require('supertest');
const { app, startDb, stopDb, buildFixture, login, PASSWORD } = require('./helpers');
const { AuditLog } = require('../src/models');

beforeAll(startDb);
afterAll(stopDb);
beforeEach(buildFixture);

describe('Authentification', () => {
  test('connexion réussie : renvoie un jeton et journalise la connexion', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'modo@test.tn', password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.role).toBe('moderator');
    expect(await AuditLog.countDocuments({ action: 'auth.login' })).toBe(1);
  });

  test('mauvais mot de passe : 401', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'modo@test.tn', password: 'faux' });
    expect(res.status).toBe(401);
  });

  test("un habitant (rôle user) ne peut pas se connecter à la console", async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'auteur@test.tn', password: PASSWORD });
    expect(res.status).toBe(401);
  });

  test('sans jeton : 401 sur les routes protégées', async () => {
    const res = await request(app).get('/api/reports');
    expect(res.status).toBe(401);
  });
});
