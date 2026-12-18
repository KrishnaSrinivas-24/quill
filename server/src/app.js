const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const authRoutes = require('./routes/auth');
const pageRoutes = require('./routes/pages');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

// Builds the app without listening, so tests can drive it with supertest.
function createApp({ clientUrl = process.env.CLIENT_URL || 'http://localhost:5173' } = {}) {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: clientUrl }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRoutes);
  app.use('/api/pages', pageRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
