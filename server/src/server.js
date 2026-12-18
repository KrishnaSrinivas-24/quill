const { env, assertConfig } = require('./config/env');
const { connectDb } = require('./config/db');
const { createApp } = require('./app');

async function main() {
  assertConfig();
  await connectDb(env.mongoUri);
  const app = createApp({ clientUrl: env.clientUrl });
  app.listen(env.port, () => console.log(`Quill API listening on http://localhost:${env.port}`));
}

main().catch((err) => {
  console.error('Failed to start Quill API:', err.message);
  process.exit(1);
});
