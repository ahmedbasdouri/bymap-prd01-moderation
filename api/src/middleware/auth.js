const jwt = require('jsonwebtoken');
const config = require('../config');
const { User } = require('../models');
const { STAFF_ROLES } = require('../constants');

/**
 * Vérifie le jeton JWT, puis relit le compte en base :
 * un compte suspendu ou un rôle modifié est pris en compte tout de suite,
 * sans attendre l'expiration du jeton.
 */
async function authenticate(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Authentification requise' });
  }

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    return res.status(401).json({ error: 'Jeton invalide ou expiré' });
  }

  const user = await User.findById(payload.sub).select('name role status').lean();
  if (!user || user.status !== 'active' || !STAFF_ROLES.includes(user.role)) {
    return res.status(401).json({ error: 'Compte non autorisé' });
  }

  req.user = { id: String(user._id), name: user.name, role: user.role };
  return next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Permission refusée' });
    }
    return next();
  };
}

module.exports = { authenticate, requireRole };
