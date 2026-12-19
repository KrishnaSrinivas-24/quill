const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const authRoutes = require('./routes/auth');
const pageRoutes = require('./routes/pages');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

// Builds the app without listening, so tests can drive it with supertest.
// trustProxy: number of reverse-proxy hops in front of the API (1 behind the bundled nginx). Without it,
// every request appears to come from the proxy's IP and all users would share one rate-limit bucket.
function createApp({ clientUrl = process.env.CLIENT_URL || 'http://localhost:5173', trustProxy = false } = {}) {
  const app = express();
  app.set('trust proxy', trustProxy);
  app.use(helmet());
  app.use(cors({ origin: clientUrl }));
  // Sized for the largest valid page: 500 blocks × 5000 characters ≈ 2.5 MB of JSON.
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRoutes);
  app.use('/api/pages', pageRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
