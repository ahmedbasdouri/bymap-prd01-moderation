const { Router } = require('express');
const { Types } = require('mongoose');
const config = require('../config');
const { Report, City } = require('../models');
const { isValidObjectId, toInt, badRequest } = require('../utils');

const router = Router();
const HOUR = 3600 * 1000;

/**
 * GET /api/stats?days=30&city=<id>
 * Signalements reçus et traités par jour et par ville, délai moyen de traitement.
 * Les jours sont calculés à l'heure de Tunis.
 */
router.get('/', async (req, res) => {
  const days = toInt(req.query.days, 30, 1, 365);
  const to = new Date();
  const from = new Date(to.getTime() - days * 24 * HOUR);

  const cityFilter = {};
  if (req.query.city !== undefined) {
    if (!isValidObjectId(req.query.city)) return badRequest(res, 'Identifiant de ville invalide');
    cityFilter.city = new Types.ObjectId(String(req.query.city));
  }

  const dayOf = (field) => ({
    $dateToString: { format: '%Y-%m-%d', date: field, timezone: config.timezone },
  });

  const [received, treated, delays, openCount, cities] = await Promise.all([
    Report.aggregate([
      { $match: { ...cityFilter, createdAt: { $gte: from } } },
      { $group: { _id: { day: dayOf('$createdAt'), city: '$city' }, count: { $sum: 1 } } },
    ]),
    Report.aggregate([
      { $match: { ...cityFilter, status: 'closed', 'decision.decidedAt': { $gte: from } } },
      { $group: { _id: { day: dayOf('$decision.decidedAt'), city: '$city' }, count: { $sum: 1 } } },
    ]),
    Report.aggregate([
      { $match: { ...cityFilter, status: 'closed', 'decision.decidedAt': { $gte: from } } },
      { $project: { city: 1, delay: { $subtract: ['$decision.decidedAt', '$createdAt'] } } },
      { $group: { _id: '$city', avg: { $avg: '$delay' }, count: { $sum: 1 } } },
    ]),
    Report.countDocuments({ ...cityFilter, status: 'open' }),
    City.find().sort({ name: 1 }).lean(),
  ]);

  // Fusion "reçus" + "traités" par (jour, ville).
  const rows = new Map();
  const row = (day, city) => {
    const key = `${day}|${city}`;
    if (!rows.has(key)) rows.set(key, { date: day, city: String(city), received: 0, treated: 0 });
    return rows.get(key);
  };
  received.forEach((r) => { row(r._id.day, r._id.city).received = r.count; });
  treated.forEach((r) => { row(r._id.day, r._id.city).treated = r.count; });
  const daily = [...rows.values()].sort((a, b) => a.date.localeCompare(b.date) || a.city.localeCompare(b.city));

  const totalTreated = delays.reduce((s, d) => s + d.count, 0);
  const weighted = delays.reduce((s, d) => s + d.avg * d.count, 0);
  const round1 = (n) => Math.round(n * 10) / 10;

  return res.json({
    from,
    to,
    days,
    cities: cities.map((c) => ({ id: String(c._id), name: c.name })),
    daily,
    avgHandlingHours: totalTreated ? round1(weighted / totalTreated / HOUR) : null,
    avgHandlingHoursByCity: delays.map((d) => ({ city: String(d._id), hours: round1(d.avg / HOUR), treated: d.count })),
    totals: {
      received: received.reduce((s, r) => s + r.count, 0),
      treated: totalTreated,
      open: openCount,
    },
  });
});

module.exports = router;
