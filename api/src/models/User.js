const { Schema, model } = require('mongoose');
const { ROLES } = require('../constants');

// Une seule collection pour les habitants (role "user") et l'équipe (moderator, admin).
const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, select: false }, // jamais renvoyé par défaut
  role: { type: String, enum: ROLES, default: 'user' },
  status: { type: String, enum: ['active', 'suspended'], default: 'active' },
  warningsCount: { type: Number, default: 0, min: 0 },
  city: { type: Schema.Types.ObjectId, ref: 'City' },
  createdAt: { type: Date, default: Date.now },
});

module.exports = model('User', userSchema);
