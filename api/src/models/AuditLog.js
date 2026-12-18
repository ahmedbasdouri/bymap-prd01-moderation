const { Schema, model } = require('mongoose');

const auditLogSchema = new Schema(
  {
    actor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    actorName: { type: String, required: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true }, // ex. "auth.login", "report.decision.remove_post"
    targetType: { type: String },
    targetId: { type: Schema.Types.ObjectId },
    motive: { type: String },
    before: { type: Schema.Types.Mixed },
    after: { type: Schema.Types.Mixed },
    at: { type: Date, default: Date.now, immutable: true },
  },
  { versionKey: false },
);

auditLogSchema.index({ at: -1 });

// Journal en ajout seul : toute modification ou suppression passant par Mongoose échoue.
async function refuse() {
  throw new Error("Le journal d'audit ne peut pas être modifié");
}
const blocked = [
  'updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace',
  'deleteOne', 'deleteMany', 'findOneAndDelete',
];
for (const op of blocked) {
  auditLogSchema.pre(op, { document: true, query: true }, refuse);
}
auditLogSchema.pre('save', async function () {
  if (!this.isNew) await refuse();
});

module.exports = model('AuditLog', auditLogSchema);
