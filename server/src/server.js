const { env, assertConfig } = require('./config/env');
const { connectDb } = require('./config/db');
const { createApp } = require('./app');

// MONGO_URI=memory starts a throwaway in-memory MongoDB (dev dependency) so the app can be tried
// without installing MongoDB. Data is lost when the process exits.
async function resolveMongoUri(uri) {
  if (uri !== 'memory') return uri;
  if (env.nodeEnv === 'production') throw new Error('MONGO_URI=memory is for local demos only');
  const { MongoMemoryServer } = require('mongodb-memory-server');
  const mongo = await MongoMemoryServer.create();
  console.warn('Using an in-memory MongoDB: data will be lost when the server stops.');
  return mongo.getUri('quill');
}

async function main() {
  assertConfig();
  await connectDb(await resolveMongoUri(env.mongoUri));
  const app = createApp({ clientUrl: env.clientUrl, trustProxy: env.trustProxy });
  app.listen(env.port, () => console.log(`Quill API listening on http://localhost:${env.port}`));
}

main().catch((err) => {
  console.error('Failed to start Quill API:', err.message);
  process.exit(1);
});
