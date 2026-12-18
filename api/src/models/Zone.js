const { Schema, model } = require('mongoose');

const zoneSchema = new Schema({
  name: { type: String, required: true, trim: true },
  city: { type: Schema.Types.ObjectId, ref: 'City', required: true, index: true },
});

module.exports = model('Zone', zoneSchema);
