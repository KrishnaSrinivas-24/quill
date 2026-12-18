// `npm run dev:memory` — run the API against a throwaway in-memory MongoDB. No database install needed.
process.env.MONGO_URI = 'memory';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'dev-only-secret-not-for-production';
require('../src/server');
