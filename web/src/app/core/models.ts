// Types des réponses de l'API (miroir des modèles Mongoose).

export type Role = 'moderator' | 'admin';
export type Reason = 'spam' | 'scam' | 'hate' | 'other';
export type ReportStatus = 'open' | 'closed';
export type Action = 'dismiss' | 'remove_post' | 'warn_author' | 'suspend_author';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface LoginResponse {
  token: string;
  user: SessionUser;
}

export interface Zone {
  _id: string;
  name: string;
}

export interface City {
  _id: string;
  name: string;
  zones?: Zone[];
}

export interface Decision {
  action: Action;
  motive: string;
  decidedAt: string;
  decidedBy: { _id: string; name: string; role: Role } | string;
}

export interface ReportListItem {
  _id: string;
  reason: Reason;
  status: ReportStatus;
  comment?: string;
  createdAt: string;
  city: City;
  post: { _id: string; text: string; status: 'published' | 'removed'; author: { _id: string; name: string } };
  decision?: Decision;
}

export interface ReportDetail extends Omit<ReportListItem, 'post'> {
  reporter: { _id: string; name: string };
  post: {
    _id: string;
    text: string;
    status: 'published' | 'removed';
    createdAt: string;
    zone: Zone;
    author: { _id: string; name: string; status: 'active' | 'suspended'; warningsCount: number };
  };
}

export interface RelatedReport {
  _id: string;
  reason: Reason;
  status: ReportStatus;
  createdAt: string;
  comment?: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface ReportQuery {
  status?: ReportStatus | '';
  reason?: Reason | '';
  city?: string;
  page?: number;
  limit?: number;
}

export interface AuditSnapshot {
  post?: { status: string };
  author?: { id: string; status: string; warningsCount: number };
  openReports?: string[];
}

export interface AuditEntry {
  _id: string;
  actorName: string;
  actorRole: Role;
  action: string;
  targetType?: string;
  targetId?: string;
  motive?: string;
  before?: AuditSnapshot;
  after?: AuditSnapshot;
  at: string;
}

export interface Stats {
  from: string;
  to: string;
  days: number;
  cities: { id: string; name: string }[];
  daily: { date: string; city: string; received: number; treated: number }[];
  avgHandlingHours: number | null;
  avgHandlingHoursByCity: { city: string; hours: number; treated: number }[];
  totals: { received: number; treated: number; open: number };
}
