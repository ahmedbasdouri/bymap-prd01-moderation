import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuditEntry, Page } from '../../core/models';
import { ROLE_LABELS, auditActionLabel, errorMessage } from '../../core/labels';

interface Change {
  label: string;
  before: string;
  after: string;
}

const STATUS_LABELS: Record<string, string> = {
  published: 'publiée',
  removed: 'retirée',
  active: 'actif',
  suspended: 'suspendu',
};

/** Journal d'audit (administrateur) : lecture seule. */
@Component({
  selector: 'app-audit',
  imports: [DatePipe],
  templateUrl: './audit.html',
})
export class Audit implements OnInit {
  private readonly api = inject(ApiService);

  protected readonly roleLabels = ROLE_LABELS;
  protected readonly actionLabel = auditActionLabel;

  protected readonly filter = signal('');
  protected readonly data = signal<Page<AuditEntry> | null>(null);
  protected readonly expanded = signal<string | null>(null);
  protected readonly error = signal('');

  ngOnInit(): void {
    this.load(1);
  }

  protected async load(page: number): Promise<void> {
    try {
      this.data.set(await firstValueFrom(this.api.audit(page, this.filter())));
      this.error.set('');
    } catch (err) {
      this.error.set(errorMessage(err));
    }
  }

  protected setFilter(event: Event): void {
    this.filter.set((event.target as HTMLSelectElement).value);
    this.load(1);
  }

  protected toggle(id: string): void {
    this.expanded.set(this.expanded() === id ? null : id);
  }

  /** Transforme "avant / après" en lignes lisibles : seules les valeurs qui changent. */
  protected changes(entry: AuditEntry): Change[] {
    const b = entry.before ?? {};
    const a = entry.after ?? {};
    const rows: Change[] = [];
    const label = (v: unknown) => STATUS_LABELS[String(v)] ?? String(v ?? '—');

    if (b.post || a.post) {
      rows.push({ label: 'Publication', before: label(b.post?.status), after: label(a.post?.status) });
    }
    if (b.author || a.author) {
      rows.push({ label: 'Compte de l’auteur', before: label(b.author?.status), after: label(a.author?.status) });
      rows.push({
        label: 'Avertissements',
        before: String(b.author?.warningsCount ?? '—'),
        after: String(a.author?.warningsCount ?? '—'),
      });
    }
    if (b.openReports || a.openReports) {
      rows.push({
        label: 'Signalements ouverts',
        before: String(b.openReports?.length ?? 0),
        after: String(a.openReports?.length ?? 0),
      });
    }
    return rows;
  }
}
