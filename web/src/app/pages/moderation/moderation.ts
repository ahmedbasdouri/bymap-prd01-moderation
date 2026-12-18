import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import {
  Action, City, Page, Reason, RelatedReport, ReportDetail, ReportListItem, ReportStatus,
} from '../../core/models';
import {
  ACTION_LABELS, ACTIONS, MOTIVE_TEMPLATES, REASON_LABELS, REASONS, ageLabel, errorMessage,
} from '../../core/labels';

const MOTIVE_MIN_LENGTH = 5;

/**
 * File de modération.
 * Une décision en 3 clics : (1) choisir le signalement, (2) choisir l'action
 * (le motif est pré-rempli et modifiable), (3) confirmer.
 * Après une décision, le signalement suivant est ouvert automatiquement.
 */
@Component({
  selector: 'app-moderation',
  imports: [DatePipe],
  templateUrl: './moderation.html',
})
export class Moderation implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);

  // Libellés pour le gabarit
  protected readonly reasons = REASONS;
  protected readonly reasonLabels = REASON_LABELS;
  protected readonly actions = ACTIONS;
  protected readonly actionLabels = ACTION_LABELS;
  protected readonly age = ageLabel;

  // Filtres
  protected readonly status = signal<ReportStatus | ''>('open');
  protected readonly reason = signal<Reason | ''>('');
  protected readonly city = signal('');
  protected readonly page = signal(1);
  protected readonly cities = signal<City[]>([]);

  // Liste
  protected readonly list = signal<Page<ReportListItem> | null>(null);
  protected readonly loadingList = signal(false);

  // Détail et décision
  protected readonly selectedId = signal<string | null>(null);
  protected readonly detail = signal<ReportDetail | null>(null);
  protected readonly related = signal<RelatedReport[]>([]);
  protected readonly action = signal<Action | null>(null);
  protected readonly motive = signal('');
  protected readonly submitting = signal(false);

  // Messages
  protected readonly error = signal('');
  protected readonly notice = signal('');

  protected readonly canConfirm = computed(
    () => !!this.action() && this.motive().trim().length >= MOTIVE_MIN_LENGTH && !this.submitting(),
  );
  protected readonly openRelated = computed(() => this.related().filter((r) => r.status === 'open').length);

  async ngOnInit(): Promise<void> {
    try {
      this.cities.set((await firstValueFrom(this.api.cities())).items);
    } catch (err) {
      this.error.set(errorMessage(err));
    }
    await this.loadList();
  }

  /** Recharge la liste avec les filtres actuels. */
  protected async loadList(): Promise<void> {
    this.loadingList.set(true);
    try {
      const page = await firstValueFrom(this.api.reports({
        status: this.status(), reason: this.reason(), city: this.city(), page: this.page(), limit: 15,
      }));
      this.list.set(page);
    } catch (err) {
      this.error.set(errorMessage(err));
    } finally {
      this.loadingList.set(false);
    }
  }

  protected setFilter(name: 'status' | 'reason' | 'city', event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (name === 'status') this.status.set(value as ReportStatus | '');
    if (name === 'reason') this.reason.set(value as Reason | '');
    if (name === 'city') this.city.set(value);
    this.page.set(1);
    this.loadList();
  }

  protected goToPage(page: number): void {
    this.page.set(page);
    this.loadList();
  }

  /** Clic n° 1 : ouvrir un signalement. */
  protected async select(id: string): Promise<void> {
    this.selectedId.set(id);
    this.action.set(null);
    this.motive.set('');
    this.error.set('');
    this.detail.set(null);
    try {
      const res = await firstValueFrom(this.api.report(id));
      if (this.selectedId() !== id) return; // un autre a été cliqué entre-temps
      this.detail.set(res.report);
      this.related.set(res.related);
    } catch (err) {
      this.error.set(errorMessage(err));
    }
  }

  /** Clic n° 2 : choisir l'action ; le motif proposé reste modifiable. */
  protected chooseAction(action: Action): void {
    this.action.set(action);
    this.motive.set(MOTIVE_TEMPLATES[action]);
  }

  protected setMotive(event: Event): void {
    this.motive.set((event.target as HTMLTextAreaElement).value);
  }

  /** Clic n° 3 : confirmer. */
  protected async confirm(): Promise<void> {
    const id = this.selectedId();
    const action = this.action();
    if (!id || !action || !this.canConfirm()) return;

    this.submitting.set(true);
    this.error.set('');
    const items = this.list()?.items ?? [];
    const position = items.findIndex((r) => r._id === id);

    try {
      const res = await firstValueFrom(this.api.decide(id, action, this.motive().trim()));
      this.notice.set(`${ACTION_LABELS[action]} : ${res.closedReports} signalement(s) clos.`);
      setTimeout(() => this.notice.set(''), 4000);
      await this.loadList();
      this.openNext(position);
    } catch (err) {
      this.error.set(errorMessage(err));
      if ((err as { status?: number }).status === 409) await this.loadList(); // déjà traité par quelqu'un d'autre
    } finally {
      this.submitting.set(false);
    }
  }

  /** Ouvre le signalement qui a pris la place de celui qu'on vient de traiter. */
  private openNext(position: number): void {
    const items = this.list()?.items ?? [];
    if (!items.length) {
      this.selectedId.set(null);
      this.detail.set(null);
      return;
    }
    const next = items[Math.min(Math.max(position, 0), items.length - 1)];
    this.select(next._id);
  }

  protected decidedByName(report: ReportDetail): string {
    const by = report.decision?.decidedBy;
    return typeof by === 'object' && by ? by.name : '';
  }
}
