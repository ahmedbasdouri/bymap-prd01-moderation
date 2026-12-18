// Valeurs autorisées, partagées par les modèles, les routes et le seed.
const REASONS = ['spam', 'scam', 'hate', 'other']; // spam, arnaque, contenu haineux, autre
const REPORT_STATUSES = ['open', 'closed'];
const ACTIONS = ['dismiss', 'remove_post', 'warn_author', 'suspend_author'];
const ROLES = ['user', 'moderator', 'admin'];
const STAFF_ROLES = ['moderator', 'admin'];
const MOTIVE_MIN_LENGTH = 5;

module.exports = { REASONS, REPORT_STATUSES, ACTIONS, ROLES, STAFF_ROLES, MOTIVE_MIN_LENGTH };
