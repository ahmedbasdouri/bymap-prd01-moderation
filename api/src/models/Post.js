const { Schema, model } = require('mongoose');

const postSchema = new Schema({
  author: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  city: { type: Schema.Types.ObjectId, ref: 'City', required: true },
  zone: { type: Schema.Types.ObjectId, ref: 'Zone', required: true },
  text: { type: String, required: true, maxlength: 2000 },
  status: { type: String, enum: ['published', 'removed'], default: 'published' },
  createdAt: { type: Date, default: Date.now },
});

module.exports = model('Post', postSchema);
