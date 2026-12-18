// Usage : npm run demo
// Lance l'API avec une base MongoDB en mémoire, déjà remplie : rien à installer.
// Les données sont perdues à l'arrêt.
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const config = require('../src/config');
const { createApp } = require('../src/app');
const { seed } = require('../src/seed/seed');
const { demoPasswords } = require('./passwords');

async function main() {
  if (!config.jwtSecret) {
    console.error('JWT_SECRET manquant : copiez .env.example en .env et remplissez-le.');
    process.exit(1);
  }
  const mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  const summary = await seed({ passwords: demoPasswords() });
  console.log('Base en mémoire remplie :', summary);

  const server = createApp().listen(config.port, () => {
    console.log(`API ByMap (mode démo) sur http://localhost:${config.port}`);
  });

  const stop = async () => {
    server.close();
    await mongoose.disconnect();
    await mongo.stop();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
