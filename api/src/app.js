const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const config = require('./config');
const { authenticate, requireRole } = require('./middleware/auth');
const { notFound, errorHandler } = require('./middleware/errors');

function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/cities', authenticate, require('./routes/cities'));
  app.use('/api/reports', authenticate, require('./routes/reports'));
  app.use('/api/stats', authenticate, require('./routes/stats'));
  app.use('/api/audit', authenticate, requireRole('admin'), require('./routes/audit'));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
