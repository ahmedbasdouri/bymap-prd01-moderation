const crypto = require('crypto');

// Les mots de passe de démonstration viennent du .env (jamais écrits dans le code).
// S'ils manquent, on en génère et on les affiche une fois.
function demoPasswords() {
  const gen = () => crypto.randomBytes(6).toString('base64url');
  const passwords = {
    admin: process.env.SEED_ADMIN_PASSWORD || gen(),
    moderator: process.env.SEED_MODERATOR_PASSWORD || gen(),
  };
  if (!process.env.SEED_ADMIN_PASSWORD || !process.env.SEED_MODERATOR_PASSWORD) {
    console.log('Mots de passe générés (non définis dans .env) :');
    console.log(`  admin@bymap.test       ${passwords.admin}`);
    console.log(`  moderateur@bymap.test  ${passwords.moderator}`);
  }
  return passwords;
}

module.exports = { demoPasswords };
