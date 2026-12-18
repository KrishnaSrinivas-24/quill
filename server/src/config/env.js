// Central, validated configuration. Fail fast at startup instead of at first request.
require('dotenv').config({ quiet: true });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/quill',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  trustProxy: Number(process.env.TRUST_PROXY) || false,
};

function assertConfig() {
  if (!env.jwtSecret) {
    throw new Error('JWT_SECRET is not set. Copy server/.env.example to server/.env and fill it in.');
  }
}

module.exports = { env, assertConfig };
