const { AuditLog } = require('../models');

/**
 * Ajoute une entrée au journal : qui (actor), quoi (action, cible), quand (at),
 * état avant et après.
 */
function record(actor, { action, targetType, targetId, motive, before, after }) {
  return AuditLog.create({
    actor: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action,
    targetType,
    targetId,
    motive,
    before,
    after,
  });
}

module.exports = { record };
