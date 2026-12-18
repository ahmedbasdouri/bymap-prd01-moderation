// Données 100 % synthétiques (noms et textes inventés).
const CITIES = {
  'Sidi Bouzid': ['Centre-ville', 'Cité Ennour', 'Zone industrielle', 'Cité Ouled Chelbi'],
  Sfax: ['Médina', 'Sakiet Ezzit', 'Route de Tunis'],
  Tunis: ['Lafayette', 'La Marsa', 'Ennasr'],
};

const FIRST_NAMES = [
  'Amine', 'Sana', 'Youssef', 'Mariem', 'Hamza', 'Ines', 'Skander', 'Rania', 'Walid', 'Nour',
  'Fares', 'Olfa', 'Bilel', 'Asma', 'Karim', 'Yasmine', 'Hatem', 'Salma', 'Mehdi', 'Emna',
];
const LAST_NAMES = [
  'Ben Ali', 'Trabelsi', 'Gharbi', 'Jebali', 'Hammami', 'Mansouri', 'Sassi', 'Khelifi',
  'Ayari', 'Dridi', 'Zouari', 'Bouazizi', 'Chaabane', 'Mejri', 'Ferchichi',
];

const NORMAL_POSTS = [
  'Promo -20 % sur les jus frais jusqu’à dimanche',
  'Nouveau menu du midi à 8 DT',
  'Coupon : un café offert pour deux achetés',
  'Ouverture d’une nouvelle librairie près du marché',
  'Soldes sur les chaussures de sport cette semaine',
  'Le salon de coiffure est ouvert le dimanche matin',
  'Atelier gratuit de dessin pour enfants samedi',
  'Arrivage de dattes Deglet Nour',
  'Pâtisserie : commandes ouvertes pour les fêtes',
  'Location de vélos à l’heure au centre-ville',
];
const SPAM_POSTS = [
  'GAGNEZ 5000 DT EN 1 JOUR !!! Cliquez sur le lien',
  'Followers gratuits, envoyez votre mot de passe',
  'Promo promo promo promo promo promo',
];
const SCAM_POSTS = [
  'iPhone neuf à 300 DT, paiement d’avance uniquement',
  'Visa garantie pour l’Europe, frais à verser avant rendez-vous',
  'Prêt sans conditions, envoyez une copie de votre CIN',
];
const HATE_POSTS = [
  '[Contenu injurieux envers un groupe de personnes – texte de démonstration]',
  '[Propos haineux visant un quartier – texte de démonstration]',
];

const REPORT_COMMENTS = [
  'Ça ressemble à une arnaque',
  'Message publié plusieurs fois',
  'Contenu choquant',
  'Lien suspect',
  '',
  '',
];

const DECISION_MOTIVES = {
  dismiss: 'Publication conforme aux règles, signalement non fondé',
  remove_post: 'Publication contraire aux règles de la communauté',
  warn_author: 'Premier manquement : avertissement envoyé à l’auteur',
  suspend_author: 'Manquements répétés et graves : compte suspendu',
};

module.exports = {
  CITIES, FIRST_NAMES, LAST_NAMES, NORMAL_POSTS, SPAM_POSTS, SCAM_POSTS, HATE_POSTS,
  REPORT_COMMENTS, DECISION_MOTIVES,
};
