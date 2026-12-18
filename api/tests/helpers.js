const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { createApp } = require('../src/app');
const { City, Zone, User, Post, Report } = require('../src/models');

const PASSWORD = 'motdepasse-test';
let mongo;

async function startDb() {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
}

async function stopDb() {
  await mongoose.disconnect();
  await mongo.stop();
}

/** Petit jeu de données connu, recréé avant chaque test. */
async function buildFixture() {
  await mongoose.connection.dropDatabase();
  const hash = await bcrypt.hash(PASSWORD, 4);

  const [sbz, sfax] = await City.create([{ name: 'Sidi Bouzid' }, { name: 'Sfax' }]);
  const [zSbz, zSfax] = await Zone.create([
    { name: 'Centre-ville', city: sbz._id },
    { name: 'Médina', city: sfax._id },
  ]);
  const [admin, moderator, author, reporter] = await User.create([
    { name: 'Admin', email: 'admin@test.tn', role: 'admin', passwordHash: hash },
    { name: 'Modo', email: 'modo@test.tn', role: 'moderator', passwordHash: hash },
    { name: 'Auteur', email: 'auteur@test.tn', city: sbz._id },
    { name: 'Habitant', email: 'habitant@test.tn', city: sbz._id },
  ]);

  const day = 24 * 3600 * 1000;
  const now = Date.now();
  const [spamPost, otherPost] = await Post.create([
    { author: author._id, city: sbz._id, zone: zSbz._id, text: 'GAGNEZ 5000 DT', createdAt: new Date(now - 5 * day) },
    { author: author._id, city: sfax._id, zone: zSfax._id, text: 'Promo jus', createdAt: new Date(now - 5 * day) },
  ]);

  // 3 signalements ouverts sur la même publication, 1 sur une autre (ville différente)
  const reports = await Report.create([
    { post: spamPost._id, reporter: reporter._id, city: sbz._id, reason: 'spam', createdAt: new Date(now - 3 * day) },
    { post: spamPost._id, reporter: reporter._id, city: sbz._id, reason: 'scam', createdAt: new Date(now - 4 * day) },
    { post: spamPost._id, reporter: reporter._id, city: sbz._id, reason: 'spam', createdAt: new Date(now - 2 * day) },
    { post: otherPost._id, reporter: reporter._id, city: sfax._id, reason: 'other', createdAt: new Date(now - 1 * day) },
  ]);

  return { cities: { sbz, sfax }, users: { admin, moderator, author, reporter }, posts: { spamPost, otherPost }, reports };
}

const app = createApp();

async function login(email) {
  const res = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
  return res.body.token;
}

module.exports = { app, startDb, stopDb, buildFixture, login, PASSWORD };
