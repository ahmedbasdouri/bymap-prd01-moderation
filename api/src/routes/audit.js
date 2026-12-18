const { Router } = require('express');
const { AuditLog } = require('../models');
const { toInt } = require('../utils');

const router = Router();

// Lecture seule : aucune route PUT, PATCH ou DELETE n'existe pour le journal.
router.get('/', async (req, res) => {
  const page = toInt(req.query.page, 1, 1, 10000);
  const limit = toInt(req.query.limit, 30, 1, 100);
  const filter = {};
  if (typeof req.query.action === 'string' && req.query.action) {
    // Filtre par préfixe, ex. "report.decision"
    const safe = req.query.action.replace(/[^a-z_.]/gi, '');
    filter.action = { $regex: `^${safe}` };
  }

  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ at: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    AuditLog.countDocuments(filter),
  ]);
  res.json({ items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });
});

module.exports = router;
