// Usage :
//   npm run seed                 efface la base puis recrée les données de démonstration
//   npm run seed -- --if-empty   ne fait rien si la base contient déjà des données (utilisé par Docker)
const mongoose = require('mongoose');
const config = require('../src/config');
const { seed } = require('../src/seed/seed');
const { City } = require('../src/models');
const { demoPasswords } = require('./passwords');

async function main() {
  await mongoose.connect(config.mongoUri);

  if (process.argv.includes('--if-empty') && (await City.estimatedDocumentCount()) > 0) {
    console.log('Base déjà remplie : seed ignoré.');
  } else {
    await mongoose.connection.dropDatabase();
    const summary = await seed({ passwords: demoPasswords() });
    console.log('Données créées :', summary);
  }

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
