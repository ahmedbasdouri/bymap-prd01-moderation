const { Types } = require('mongoose');
const bcrypt = require('bcryptjs');
const { City, Zone, User, Post, Report, AuditLog } = require('../models');
const { createRandom } = require('./random');
const D = require('./data');

const DAY = 24 * 3600 * 1000;
const HOUR = 3600 * 1000;

/**
 * Crée les données de démonstration :
 * 3 villes, 10 zones, 50 habitants (+ comptes équipe), 200 publications,
 * 60 signalements répartis sur 30 jours, dont une partie déjà traitée.
 *
 * Toute la génération se fait en mémoire (avec des _id créés à l'avance),
 * puis tout est inséré d'un coup.
 */
async function seed({ now = new Date(), randomSeed = 42, passwords }) {
  const rnd = createRandom(randomSeed);
  const id = () => new Types.ObjectId();
  const ago = (ms) => new Date(now.getTime() - ms);

  // --- Villes et zones
  const cities = [];
  const zones = [];
  for (const [name, zoneNames] of Object.entries(D.CITIES)) {
    const city = { _id: id(), name };
    cities.push(city);
    zoneNames.forEach((z) => zones.push({ _id: id(), name: z, city: city._id }));
  }

  // --- Équipe (seuls comptes qui peuvent se connecter)
  const [adminHash, modHash] = await Promise.all([
    bcrypt.hash(passwords.admin, 10),
    bcrypt.hash(passwords.moderator, 10),
  ]);
  const admin = { _id: id(), name: 'Admin ByMap', email: 'admin@bymap.test', role: 'admin', passwordHash: adminHash };
  const moderator = { _id: id(), name: 'Modérateur ByMap', email: 'moderateur@bymap.test', role: 'moderator', passwordHash: modHash };

  // --- 50 habitants
  const users = [];
  for (let i = 1; i <= 50; i += 1) {
    const city = rnd.pick(cities);
    users.push({
      _id: id(),
      name: `${rnd.pick(D.FIRST_NAMES)} ${rnd.pick(D.LAST_NAMES)}`,
      email: `habitant${String(i).padStart(2, '0')}@example.test`,
      role: 'user',
      status: 'active',
      warningsCount: 0,
      city: city._id,
      createdAt: ago(rnd.int(40, 200) * DAY),
    });
  }

  // --- 200 publications sur les 30 derniers jours ; ~15 % de contenus douteux
  const posts = [];
  for (let i = 0; i < 200; i += 1) {
    const author = rnd.pick(users);
    const cityZones = zones.filter((z) => String(z.city) === String(author.city));
    const kind = rnd.weighted([['normal', 85], ['spam', 6], ['scam', 6], ['hate', 3]]);
    const texts = { normal: D.NORMAL_POSTS, spam: D.SPAM_POSTS, scam: D.SCAM_POSTS, hate: D.HATE_POSTS }[kind];
    posts.push({
      _id: id(),
      author: author._id,
      city: author.city,
      zone: rnd.pick(cityZones)._id,
      text: rnd.pick(texts),
      status: 'published',
      createdAt: ago(rnd.next() * 30 * DAY),
      kind, // utilisé seulement pour générer des signalements réalistes, pas stocké
    });
  }

  // --- 60 signalements : surtout sur les contenus douteux, parfois plusieurs par publication
  const suspicious = posts.filter((p) => p.kind !== 'normal');
  const reasonFor = { spam: 'spam', scam: 'scam', hate: 'hate' };
  const reports = [];
  for (let i = 0; i < 60; i += 1) {
    const post = rnd.next() < 0.75 ? rnd.pick(suspicious) : rnd.pick(posts);
    let reporter = rnd.pick(users);
    while (String(reporter._id) === String(post.author)) reporter = rnd.pick(users);
    const reason = post.kind === 'normal'
      ? rnd.weighted([['other', 60], ['spam', 30], ['scam', 10]])
      : rnd.weighted([[reasonFor[post.kind], 80], ['other', 20]]);
    const sincePost = now.getTime() - post.createdAt.getTime();
    reports.push({
      _id: id(),
      post: post._id,
      reporter: reporter._id,
      city: post.city,
      reason,
      comment: rnd.pick(D.REPORT_COMMENTS) || undefined,
      status: 'open',
      createdAt: new Date(post.createdAt.getTime() + rnd.next() * sincePost),
    });
  }

  // --- Décisions passées : pour ~65 % des publications signalées, un membre de l'équipe
  //     a décidé quelques heures après un signalement ; cela clôt les signalements
  //     ouverts à ce moment-là (même règle que l'API).
  const audits = [];
  const byPost = new Map();
  reports.forEach((r) => {
    const key = String(r.post);
    if (!byPost.has(key)) byPost.set(key, []);
    byPost.get(key).push(r);
  });

  for (const [postId, list] of byPost) {
    list.sort((a, b) => a.createdAt - b.createdAt);
    if (rnd.next() > 0.65) continue;

    const trigger = list[rnd.int(0, list.length - 1)];
    const decidedAt = new Date(trigger.createdAt.getTime() + (0.5 + rnd.next() * 47.5) * HOUR);
    if (decidedAt > now) continue;

    const post = posts.find((p) => String(p._id) === postId);
    const author = users.find((u) => String(u._id) === String(post.author));
    const action = post.kind === 'normal'
      ? 'dismiss'
      : rnd.weighted([['remove_post', 50], ['warn_author', 25], ['suspend_author', 10], ['dismiss', 15]]);
    const actor = action === 'suspend_author' || rnd.next() < 0.3 ? admin : moderator;
    const closing = list.filter((r) => r.status === 'open' && r.createdAt <= decidedAt);

    const before = {
      post: { status: post.status },
      author: { id: author._id, status: author.status, warningsCount: author.warningsCount },
      openReports: closing.map((r) => r._id),
    };
    if (action === 'remove_post') post.status = 'removed';
    if (action === 'warn_author') author.warningsCount += 1;
    if (action === 'suspend_author') author.status = 'suspended';

    const decision = {
      action,
      motive: D.DECISION_MOTIVES[action],
      decidedBy: actor._id,
      decidedAt,
      triggeredBy: trigger._id,
    };
    closing.forEach((r) => { r.status = 'closed'; r.decision = decision; });

    audits.push({
      actor: actor._id,
      actorName: actor.name,
      actorRole: actor.role,
      action: `report.decision.${action}`,
      targetType: 'Post',
      targetId: post._id,
      motive: decision.motive,
      before,
      after: {
        post: { status: post.status },
        author: { id: author._id, status: author.status, warningsCount: author.warningsCount },
        openReports: [],
      },
      at: decidedAt,
    });
  }

  // --- Insertion
  await City.insertMany(cities);
  await Zone.insertMany(zones);
  await User.insertMany([admin, moderator, ...users]);
  await Post.insertMany(posts.map(({ kind, ...p }) => p));
  await Report.insertMany(reports);
  await AuditLog.insertMany(audits);

  return {
    cities: cities.length,
    zones: zones.length,
    users: users.length,
    staff: 2,
    posts: posts.length,
    reports: reports.length,
    openReports: reports.filter((r) => r.status === 'open').length,
    decisions: audits.length,
  };
}

module.exports = { seed };
