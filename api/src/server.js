const mongoose = require('mongoose');
const config = require('./config');
const { createApp } = require('./app');

async function main() {
  if (!config.jwtSecret) {
    console.error('JWT_SECRET manquant : copiez .env.example en .env et remplissez-le.');
    process.exit(1);
  }
  await mongoose.connect(config.mongoUri);
  createApp().listen(config.port, () => {
    console.log(`API ByMap prête sur http://localhost:${config.port}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
