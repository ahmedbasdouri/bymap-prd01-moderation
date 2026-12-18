const request = require('supertest');
const { app, startDb, stopDb, buildFixture, login } = require('./helpers');
const { Report, Post, User, AuditLog } = require('../src/models');

let fx;
beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => { fx = await buildFixture(); });

const auth = (token) => ({ Authorization: `Bearer ${token}` });

describe('File de modération', () => {
  test('liste filtrée par ville, triée du plus ancien au plus récent, paginée', async () => {
    const token = await login('modo@test.tn');
    const res = await request(app)
      .get('/api/reports')
      .query({ status: 'open', city: String(fx.cities.sbz._id), limit: 2, page: 1 })
      .set(auth(token));

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(3);
    expect(res.body.pages).toBe(2);
    expect(res.body.items).toHaveLength(2);
    const dates = res.body.items.map((r) => new Date(r.createdAt).getTime());
    expect(dates[0]).toBeLessThan(dates[1]);
    expect(res.body.items[0].reason).toBe('scam'); // le plus ancien (il y a 4 jours)
  });

  test('filtre par motif', async () => {
    const token = await login('modo@test.tn');
    const res = await request(app).get('/api/reports').query({ reason: 'spam' }).set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
  });

  test('valeur de filtre inconnue : 400', async () => {
    const token = await login('modo@test.tn');
    const res = await request(app).get('/api/reports').query({ reason: 'bidon' }).set(auth(token));
    expect(res.status).toBe(400);
  });

  test('détail : renvoie la publication et les autres signalements de cette publication', async () => {
    const token = await login('modo@test.tn');
    const res = await request(app).get(`/api/reports/${fx.reports[0]._id}`).set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.report.post.text).toBe('GAGNEZ 5000 DT');
    expect(res.body.related).toHaveLength(2);
  });
});

describe('Décisions', () => {
  test('une décision sans motif écrit est refusée (400)', async () => {
    const token = await login('modo@test.tn');
    const res = await request(app)
      .post(`/api/reports/${fx.reports[0]._id}/decision`)
      .set(auth(token))
      .send({ action: 'remove_post', motive: '  ' });
    expect(res.status).toBe(400);
    expect((await Report.findById(fx.reports[0]._id)).status).toBe('open');
  });

  test('retirer la publication clôt tous ses signalements ouverts et journalise avant/après', async () => {
    const token = await login('modo@test.tn');
    const res = await request(app)
      .post(`/api/reports/${fx.reports[0]._id}/decision`)
      .set(auth(token))
      .send({ action: 'remove_post', motive: 'Spam manifeste' });

    expect(res.status).toBe(200);
    expect(res.body.closedReports).toBe(3);

    expect((await Post.findById(fx.posts.spamPost._id)).status).toBe('removed');
    expect(await Report.countDocuments({ post: fx.posts.spamPost._id, status: 'open' })).toBe(0);
    // Le signalement de l'autre publication reste ouvert
    expect((await Report.findById(fx.reports[3]._id)).status).toBe('open');

    const entry = await AuditLog.findOne({ action: 'report.decision.remove_post' }).lean();
    expect(entry.actorName).toBe('Modo');
    expect(entry.motive).toBe('Spam manifeste');
    expect(entry.before.post.status).toBe('published');
    expect(entry.after.post.status).toBe('removed');
    expect(entry.before.openReports).toHaveLength(3);
  });

  test('avertir l’auteur incrémente son compteur d’avertissements', async () => {
    const token = await login('modo@test.tn');
    const res = await request(app)
      .post(`/api/reports/${fx.reports[3]._id}/decision`)
      .set(auth(token))
      .send({ action: 'warn_author', motive: 'Premier avertissement' });
    expect(res.status).toBe(200);
    expect((await User.findById(fx.users.author._id)).warningsCount).toBe(1);
  });

  test('un signalement déjà traité ne peut pas être décidé deux fois (409)', async () => {
    const token = await login('modo@test.tn');
    const url = `/api/reports/${fx.reports[0]._id}/decision`;
    await request(app).post(url).set(auth(token)).send({ action: 'dismiss', motive: 'Non fondé' });
    const res = await request(app).post(url).set(auth(token)).send({ action: 'dismiss', motive: 'Non fondé' });
    expect(res.status).toBe(409);
  });
});

describe('Permissions', () => {
  test('un modérateur ne peut pas suspendre un compte (403) et rien ne change', async () => {
    const token = await login('modo@test.tn');
    const res = await request(app)
      .post(`/api/reports/${fx.reports[0]._id}/decision`)
      .set(auth(token))
      .send({ action: 'suspend_author', motive: 'Récidive' });

    expect(res.status).toBe(403);
    expect((await User.findById(fx.users.author._id)).status).toBe('active');
    expect((await Report.findById(fx.reports[0]._id)).status).toBe('open');
  });

  test('un administrateur peut suspendre un compte', async () => {
    const token = await login('admin@test.tn');
    const res = await request(app)
      .post(`/api/reports/${fx.reports[0]._id}/decision`)
      .set(auth(token))
      .send({ action: 'suspend_author', motive: 'Récidive grave' });
    expect(res.status).toBe(200);
    expect((await User.findById(fx.users.author._id)).status).toBe('suspended');
  });

  test('un compte de l’équipe suspendu perd l’accès même avec un jeton valide', async () => {
    const token = await login('modo@test.tn');
    await User.updateOne({ _id: fx.users.moderator._id }, { status: 'suspended' });
    const res = await request(app).get('/api/reports').set(auth(token));
    expect(res.status).toBe(401);
  });
});
