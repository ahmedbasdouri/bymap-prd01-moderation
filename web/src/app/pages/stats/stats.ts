import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Stats } from '../../core/models';
import { errorMessage } from '../../core/labels';

interface DayRow {
  date: string;
  label: string;
  received: number;
  treated: number;
  byCity: Record<string, { received: number; treated: number }>;
}

/** Jour "AAAA-MM-JJ" à l'heure de Tunis (comme l'API). */
const tunisDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Tunis', year: 'numeric', month: '2-digit', day: '2-digit',
});

@Component({
  selector: 'app-stats',
  imports: [DecimalPipe],
  templateUrl: './stats.html',
})
export class StatsPage implements OnInit {
  private readonly api = inject(ApiService);

  protected readonly days = signal(30);
  protected readonly city = signal('');
  protected readonly stats = signal<Stats | null>(null);
  protected readonly error = signal('');

  /** Une ligne par jour de la période, même les jours sans signalement. */
  protected readonly rows = computed<DayRow[]>(() => {
    const s = this.stats();
    if (!s) return [];
    const rows: DayRow[] = [];
    const byDate = new Map<string, DayRow>();
    const end = new Date(s.to).getTime();
    for (let t = new Date(s.from).getTime() + 3600_000; t <= end + 3600_000; t += 86_400_000) {
      const date = tunisDay.format(new Date(Math.min(t, end)));
      if (byDate.has(date)) continue;
      const row: DayRow = { date, label: date.slice(8, 10) + '/' + date.slice(5, 7), received: 0, treated: 0, byCity: {} };
      byDate.set(date, row);
      rows.push(row);
    }
    for (const d of s.daily) {
      const row = byDate.get(d.date);
      if (!row) continue;
      row.received += d.received;
      row.treated += d.treated;
      row.byCity[d.city] = { received: d.received, treated: d.treated };
    }
    return rows;
  });

  /** Hauteur max du graphique. */
  protected readonly maxValue = computed(() => Math.max(1, ...this.rows().map((r) => Math.max(r.received, r.treated))));

  /** Villes affichées dans le tableau (toutes, ou celle filtrée). */
  protected readonly shownCities = computed(() => {
    const s = this.stats();
    if (!s) return [];
    return this.city() ? s.cities.filter((c) => c.id === this.city()) : s.cities;
  });

  protected readonly cityDelays = computed(() => {
    const s = this.stats();
    if (!s) return [];
    return this.shownCities().map((c) => {
      const received = s.daily.filter((d) => d.city === c.id).reduce((sum, d) => sum + d.received, 0);
      const delay = s.avgHandlingHoursByCity.find((d) => d.city === c.id);
      return { name: c.name, received, treated: delay?.treated ?? 0, hours: delay?.hours ?? null };
    });
  });

  ngOnInit(): void {
    this.load();
  }

  protected async load(): Promise<void> {
    try {
      this.stats.set(await firstValueFrom(this.api.stats(this.days(), this.city())));
      this.error.set('');
    } catch (err) {
      this.error.set(errorMessage(err));
    }
  }

  protected setDays(event: Event): void {
    this.days.set(Number((event.target as HTMLSelectElement).value));
    this.load();
  }

  protected setCity(event: Event): void {
    this.city.set((event.target as HTMLSelectElement).value);
    this.load();
  }

  protected height(value: number): string {
    return `${(value / this.maxValue()) * 100}%`;
  }
}
