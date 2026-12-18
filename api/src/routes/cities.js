const { Router } = require('express');
const { City, Zone } = require('../models');

const router = Router();

// Villes et zones, pour remplir les filtres de l'interface.
router.get('/', async (req, res) => {
  const [cities, zones] = await Promise.all([
    City.find().sort({ name: 1 }).lean(),
    Zone.find().sort({ name: 1 }).lean(),
  ]);
  const items = cities.map((c) => ({
    ...c,
    zones: zones.filter((z) => String(z.city) === String(c._id)),
  }));
  res.json({ items });
});

module.exports = router;
