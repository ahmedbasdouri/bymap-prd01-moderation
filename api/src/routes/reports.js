const { Router } = require('express');
const { Report, Post, User } = require('../models');
const { REASONS, REPORT_STATUSES, ACTIONS, MOTIVE_MIN_LENGTH } = require('../constants');
const audit = require('../services/audit');
const { isValidObjectId, toInt, badRequest } = require('../utils');

const router = Router();

/**
 * GET /api/reports?status=open&reason=spam&city=<id>&page=1&limit=20
 * Tri du plus ancien au plus récent (on traite d'abord ce qui attend depuis le plus longtemps).
 */
router.get('/', async (req, res) => {
  const { status, reason, city } = req.query;
  const filter = {};

  if (status !== undefined) {
    if (!REPORT_STATUSES.includes(status)) return badRequest(res, 'Statut inconnu');
    filter.status = status;
  }
  if (reason !== undefined) {
    if (!REASONS.includes(reason)) return badRequest(res, 'Motif inconnu');
    filter.reason = reason;
  }
  if (city !== undefined) {
    if (!isValidObjectId(city)) return badRequest(res, 'Identifiant de ville invalide');
    filter.city = city;
  }

  const page = toInt(req.query.page, 1, 1, 10000);
  const limit = toInt(req.query.limit, 20, 1, 100);

  const [items, total] = await Promise.all([
    Report.find(filter)
      .sort({ createdAt: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('city', 'name')
      .populate({ path: 'post', select: 'text status author', populate: { path: 'author', select: 'name' } })
      .lean(),
    Report.countDocuments(filter),
  ]);

  return res.json({ items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });
});

/** GET /api/reports/:id : le signalement, sa publication et les autres signalements de la publication. */
router.get('/:id', async (req, res) => {
  if (!isValidObjectId(req.params.id)) return badRequest(res, 'Identifiant invalide');

  const report = await Report.findById(req.params.id)
    .populate('city', 'name')
    .populate('reporter', 'name')
    .populate('decision.decidedBy', 'name role')
    .populate({
      path: 'post',
      populate: [
        { path: 'author', select: 'name status warningsCount' },
        { path: 'zone', select: 'name' },
      ],
    })
    .lean();
  if (!report) return res.status(404).json({ error: 'Signalement introuvable' });

  const related = await Report.find({ post: report.post._id, _id: { $ne: report._id } })
    .sort({ createdAt: 1 })
    .select('reason status createdAt comment')
    .lean();

  return res.json({ report, related });
});

/**
 * POST /api/reports/:id/decision  { action, motive }
 * Une décision porte sur la publication : elle clôt tous ses signalements encore ouverts.
 */
router.post('/:id/decision', async (req, res) => {
  const { action } = req.body || {};
  const motive = typeof req.body?.motive === 'string' ? req.body.motive.trim() : '';

  if (!isValidObjectId(req.params.id)) return badRequest(res, 'Identifiant invalide');
  if (!ACTIONS.includes(action)) return badRequest(res, 'Action inconnue');
  if (motive.length < MOTIVE_MIN_LENGTH) {
    return badRequest(res, `Un motif écrit est obligatoire (${MOTIVE_MIN_LENGTH} caractères minimum)`);
  }
  if (action === 'suspend_author' && req.user.role !== 'admin') {
    return res.status(403).json({ error: "Seul un administrateur peut suspendre un compte" });
  }

  const decision = {
    action,
    motive,
    decidedBy: req.user.id,
    decidedAt: new Date(),
    triggeredBy: req.params.id,
  };

  // 1. On "réserve" le signalement de façon atomique : s'il est déjà clos
  //    (par exemple par un autre modérateur au même moment), on s'arrête.
  const report = await Report.findOneAndUpdate(
    { _id: req.params.id, status: 'open' },
    { $set: { status: 'closed', decision } },
    { new: true },
  );
  if (!report) {
    const exists = await Report.exists({ _id: req.params.id });
    return exists
      ? res.status(409).json({ error: 'Ce signalement est déjà traité' })
      : res.status(404).json({ error: 'Signalement introuvable' });
  }

  const post = await Post.findById(report.post);
  const author = await User.findById(post.author);
  const otherOpen = await Report.find({ post: post._id, status: 'open' }).select('_id').lean();

  const before = {
    post: { status: post.status },
    author: { id: author._id, status: author.status, warningsCount: author.warningsCount },
    openReports: [report._id, ...otherOpen.map((r) => r._id)],
  };

  // 2. On applique l'effet de la décision.
  if (action === 'remove_post') {
    await Post.updateOne({ _id: post._id }, { $set: { status: 'removed' } });
  } else if (action === 'warn_author') {
    await User.updateOne({ _id: author._id }, { $inc: { warningsCount: 1 } });
  } else if (action === 'suspend_author') {
    await User.updateOne({ _id: author._id }, { $set: { status: 'suspended' } });
  }

  // 3. On clôt les autres signalements ouverts de la même publication.
  await Report.updateMany(
    { post: post._id, status: 'open' },
    { $set: { status: 'closed', decision } },
  );

  const [postAfter, authorAfter] = await Promise.all([
    Post.findById(post._id).select('status').lean(),
    User.findById(author._id).select('status warningsCount').lean(),
  ]);
  const after = {
    post: { status: postAfter.status },
    author: { id: author._id, status: authorAfter.status, warningsCount: authorAfter.warningsCount },
    openReports: [],
  };

  // 4. On journalise : qui, quoi, quand, avant, après.
  await audit.record(req.user, {
    action: `report.decision.${action}`,
    targetType: 'Post',
    targetId: post._id,
    motive,
    before,
    after,
  });

  return res.json({ report, closedReports: before.openReports.length });
});

module.exports = router;
