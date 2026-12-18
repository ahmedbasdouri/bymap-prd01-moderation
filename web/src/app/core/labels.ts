import { Action, Reason, Role } from './models';

// Libellés français affichés à l'écran (la base garde des codes en anglais).

export const REASON_LABELS: Record<Reason, string> = {
  spam: 'Spam',
  scam: 'Arnaque',
  hate: 'Contenu haineux',
  other: 'Autre',
};

export const ACTION_LABELS: Record<Action, string> = {
  dismiss: 'Classer sans suite',
  remove_post: 'Retirer la publication',
  warn_author: "Avertir l'auteur",
  suspend_author: "Suspendre l'auteur",
};

// Motif proposé par défaut : le modérateur peut le modifier avant de confirmer.
export const MOTIVE_TEMPLATES: Record<Action, string> = {
  dismiss: 'Publication conforme aux règles, signalement non fondé.',
  remove_post: 'Publication contraire aux règles de la communauté.',
  warn_author: "Manquement aux règles : avertissement envoyé à l'auteur.",
  suspend_author: 'Manquements graves ou répétés : compte suspendu.',
};

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Administrateur',
  moderator: 'Modérateur',
};

export const ACTIONS: Action[] = ['dismiss', 'remove_post', 'warn_author', 'suspend_author'];
export const REASONS: Reason[] = ['spam', 'scam', 'hate', 'other'];

export function auditActionLabel(action: string): string {
  if (action === 'auth.login') return 'Connexion';
  const prefix = 'report.decision.';
  if (action.startsWith(prefix)) {
    const a = action.slice(prefix.length) as Action;
    return `Décision : ${ACTION_LABELS[a] ?? a}`;
  }
  return action;
}

/** "il y a 3 j 4 h" */
export function ageLabel(iso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  return rest ? `il y a ${days} j ${rest} h` : `il y a ${days} j`;
}

/** Message d'erreur lisible à partir d'une erreur HTTP de l'API. */
export function errorMessage(err: unknown): string {
  const e = err as { status?: number; error?: { error?: string } };
  if (e?.error?.error) return e.error.error;
  if (e?.status === 0) return "Impossible de joindre l'API. Est-elle lancée ?";
  return 'Une erreur est survenue.';
}
