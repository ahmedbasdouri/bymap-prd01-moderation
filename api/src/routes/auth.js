const { Router } = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { rateLimit } = require('express-rate-limit');
const config = require('../config');
const { User } = require('../models');
const { STAFF_ROLES } = require('../constants');
const audit = require('../services/audit');
const { authenticate } = require('../middleware/auth');

const router = Router();

// Limite les essais de mot de passe (désactivé pendant les tests).
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skip: () => process.env.NODE_ENV === 'test',
  message: { error: 'Trop de tentatives, réessayez plus tard' },
});

router.post('/login', loginLimiter, async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'E-mail et mot de passe requis' });
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+passwordHash');
  const allowed = user
    && user.passwordHash
    && STAFF_ROLES.includes(user.role)
    && user.status === 'active'
    && (await bcrypt.compare(password, user.passwordHash));

  // Même message dans tous les cas : on ne révèle pas si le compte existe.
  if (!allowed) return res.status(401).json({ error: 'Identifiants invalides' });

  const token = jwt.sign({ role: user.role }, config.jwtSecret, {
    subject: String(user._id),
    expiresIn: config.jwtExpiresIn,
  });

  const actor = { id: user._id, name: user.name, role: user.role };
  await audit.record(actor, { action: 'auth.login', targetType: 'User', targetId: user._id });

  return res.json({
    token,
    user: { id: user._id, name: user.name, email: user.email, role: user.role },
  });
});

router.get('/me', authenticate, (req, res) => res.json({ user: req.user }));

module.exports = router;
