const { Schema, model } = require('mongoose');
const { REASONS, REPORT_STATUSES, ACTIONS } = require('../constants');

// La décision est copiée sur chaque signalement qu'elle a clos.
const decisionSchema = new Schema(
  {
    action: { type: String, enum: ACTIONS, required: true },
    motive: { type: String, required: true },
    decidedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    decidedAt: { type: Date, required: true },
    // Le signalement depuis lequel le modérateur a pris la décision.
    triggeredBy: { type: Schema.Types.ObjectId, ref: 'Report' },
  },
  { _id: false },
);

const reportSchema = new Schema({
  post: { type: Schema.Types.ObjectId, ref: 'Post', required: true, index: true },
  reporter: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  // Copie de la ville de la publication : permet de filtrer sans jointure.
  city: { type: Schema.Types.ObjectId, ref: 'City', required: true },
  reason: { type: String, enum: REASONS, required: true },
  comment: { type: String, maxlength: 500 },
  status: { type: String, enum: REPORT_STATUSES, default: 'open' },
  createdAt: { type: Date, default: Date.now },
  decision: { type: decisionSchema, default: undefined },
});

// Index adaptés à la file : filtre par statut / ville, tri du plus ancien au plus récent.
reportSchema.index({ status: 1, createdAt: 1 });
reportSchema.index({ city: 1, status: 1, createdAt: 1 });

module.exports = model('Report', reportSchema);
