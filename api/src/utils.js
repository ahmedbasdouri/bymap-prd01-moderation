const { isValidObjectId } = require('mongoose');

function toInt(value, fallback, min, max) {
  const n = Number.parseInt(value, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(Math.max(n, min), max);
}

function badRequest(res, message) {
  return res.status(400).json({ error: message });
}

module.exports = { isValidObjectId, toInt, badRequest };
